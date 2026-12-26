use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalTrackInfo {
    pub path: String,
    pub title: String,
    pub file_name: String,
    pub size: u64,
    pub extension: String,
}

const AUDIO_EXTENSIONS: &[&str] = &[
    "mp3", "wav", "flac", "ogg", "m4a", "aac", "opus", "webm", "aiff",
];

fn is_audio_file(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| AUDIO_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
        .unwrap_or(false)
}

fn to_track_info(path: &Path) -> LocalTrackInfo {
    let file_name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "未知音频".to_string());
    let title = path
        .file_stem()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| file_name.clone());
    let extension = path
        .extension()
        .map(|n| n.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let size = fs::metadata(path).map(|m| m.len()).unwrap_or(0);

    LocalTrackInfo {
        path: path.to_string_lossy().to_string(),
        title,
        file_name,
        size,
        extension,
    }
}

fn scan_dir(dir: &Path, out: &mut Vec<LocalTrackInfo>, depth: usize) {
    if depth > 4 || out.len() >= 500 {
        return;
    }
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(_) => return,
    };
    let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    paths.sort();
    for path in paths {
        if path.is_dir() {
            scan_dir(&path, out, depth + 1);
        } else if is_audio_file(&path) {
            out.push(to_track_info(&path));
            if out.len() >= 500 {
                break;
            }
        }
    }
}

#[tauri::command]
async fn select_audio_files(app: tauri::AppHandle) -> Result<Vec<LocalTrackInfo>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("音频文件", AUDIO_EXTENSIONS)
        .blocking_pick_files();

    let Some(files) = picked else {
        return Ok(Vec::new());
    };
    Ok(files
        .into_iter()
        .filter_map(|p| p.into_path().ok())
        .filter(|p| is_audio_file(p))
        .map(|p| to_track_info(&p))
        .collect())
}

#[tauri::command]
async fn select_music_folder(app: tauri::AppHandle) -> Result<Vec<LocalTrackInfo>, String> {
    let Some(folder) = app.dialog().file().blocking_pick_folder() else {
        return Ok(Vec::new());
    };
    let path = folder
        .into_path()
        .map_err(|e| format!("无法解析所选文件夹: {:?}", e))?;
    let mut tracks = Vec::new();
    scan_dir(&path, &mut tracks, 0);
    Ok(tracks)
}

fn state_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {}", e))?
        .join("aura-music");
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建数据目录: {}", e))?;
    Ok(dir.join("library.json"))
}

#[tauri::command]
fn load_library_state(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let file = state_file(&app)?;
    if !file.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(file).map_err(|e| format!("读取本地数据失败: {}", e))?;
    Ok(Some(content))
}

#[tauri::command]
fn save_library_state(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let file = state_file(&app)?;
    fs::write(file, json).map_err(|e| format!("保存本地数据失败: {}", e))?;
    Ok(())
}

/// 圆角半径（逻辑像素），需与 CSS 的 --window-radius 保持一致。
#[cfg(windows)]
const WINDOW_CORNER_RADIUS: f64 = 16.0;

/// Windows 11 原生圆角：直接通过 DWM 裁剪窗口四角。
/// 返回是否生效（Win10 上该属性不被支持，会返回错误码）。
#[cfg(windows)]
fn apply_rounded_corners(hwnd: isize) -> bool {
    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(
            hwnd: *mut std::ffi::c_void,
            attr: u32,
            attr_value: *const std::ffi::c_void,
            attr_size: u32,
        ) -> i32;
    }
    const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
    const DWMWCP_ROUND: i32 = 2;
    unsafe {
        DwmSetWindowAttribute(
            hwnd as *mut std::ffi::c_void,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &DWMWCP_ROUND as *const i32 as *const std::ffi::c_void,
            std::mem::size_of::<i32>() as u32,
        ) == 0
    }
}

/// Windows 10 没有系统圆角：用 SetWindowRgn 把窗口本身裁成圆角矩形。
/// 窗口是完全不透明的（transparent = false），窗口内不存在透明像素，
/// 因此后方内容（桌面、其他窗口）不可能透出，也不需要再画一圈阴影去遮挡。
#[cfg(windows)]
fn apply_rounded_region(hwnd: isize, radius: i32) {
    #[repr(C)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn SetWindowRgn(
            hwnd: *mut std::ffi::c_void,
            hrgn: *mut std::ffi::c_void,
            redraw: i32,
        ) -> i32;
        fn GetClientRect(hwnd: *mut std::ffi::c_void, rect: *mut Rect) -> i32;
    }
    #[link(name = "gdi32")]
    extern "system" {
        fn CreateRoundRectRgn(
            x1: i32,
            y1: i32,
            x2: i32,
            y2: i32,
            cx: i32,
            cy: i32,
        ) -> *mut std::ffi::c_void;
        fn DeleteObject(object: *mut std::ffi::c_void) -> i32;
    }

    let ptr = hwnd as *mut std::ffi::c_void;
    unsafe {
        // radius <= 0：清除区域（最大化或 Win11 交给 DWM 处理时使用）
        if radius <= 0 {
            SetWindowRgn(ptr, std::ptr::null_mut(), 1);
            return;
        }
        let mut rc = Rect {
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
        };
        if GetClientRect(ptr, &mut rc as *mut Rect) == 0 {
            return;
        }
        // 窗口样式已清掉 CAPTION / THICKFRAME，客户区原点即窗口原点
        let width = rc.right - rc.left;
        let height = rc.bottom - rc.top;
        if width <= 0 || height <= 0 {
            return;
        }
        let diameter = radius * 2;
        let region = CreateRoundRectRgn(0, 0, width, height, diameter, diameter);
        if region.is_null() {
            return;
        }
        // SetWindowRgn 成功后系统接管该区域；失败时需自行释放
        if SetWindowRgn(ptr, region, 1) == 0 {
            DeleteObject(region);
        }
    }
}

/// 强制无边框：tao 在窗口状态变化（最大化 / 还原 / 最小化）时会用
/// `WindowFlags::to_window_styles()` 重新设置窗口样式，把 WS_CAPTION | WS_THICKFRAME 加回来，
/// 于是窗口又变回带原生边框的窗口（最大化时超出屏幕、边缘露出原生边框与任务栏）。
/// 这里在样式被还原时重新清掉。返回是否发生了修正。
#[cfg(windows)]
fn ensure_borderless(hwnd: isize) -> bool {
    #[link(name = "user32")]
    extern "system" {
        fn GetWindowLongW(hwnd: *mut std::ffi::c_void, n_index: i32) -> i32;
        fn SetWindowLongW(hwnd: *mut std::ffi::c_void, n_index: i32, dw_new_long: i32) -> i32;
        fn SetWindowPos(
            hwnd: *mut std::ffi::c_void,
            hwnd_insert_after: *mut std::ffi::c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
    }
    const GWL_STYLE: i32 = -16;
    const WS_CAPTION: i32 = 0x00C0_0000u32 as i32;
    const WS_THICKFRAME: i32 = 0x0004_0000;
    const WS_POPUP: i32 = 0x8000_0000u32 as i32;
    const SWP_FRAMECHANGED: u32 = 0x0020;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOZORDER: u32 = 0x0004;
    const SWP_NOACTIVATE: u32 = 0x0010;

    let ptr = hwnd as *mut std::ffi::c_void;
    unsafe {
        let style = GetWindowLongW(ptr, GWL_STYLE);
        // 已经是无边框：不做任何改动，避免与系统 / tao 反复互相覆盖
        if style & (WS_CAPTION | WS_THICKFRAME) == 0 {
            return false;
        }

        let new_style = (style & !(WS_CAPTION | WS_THICKFRAME)) | WS_POPUP;
        SetWindowLongW(ptr, GWL_STYLE, new_style);
        SetWindowPos(
            ptr,
            std::ptr::null_mut(),
            0,
            0,
            0,
            0,
            SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
        );
        true
    }
}

/// 最大化时把窗口对齐到显示器工作区（不含任务栏）：
/// 无边框窗口最大化会铺满整个显示器，任务栏会盖住底部播放条；
/// 对齐到工作区后既不遮挡任务栏，也不会露出任何原生边框。
#[cfg(windows)]
fn fit_maximized_to_work_area(hwnd: isize) {
    #[repr(C)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    struct MonitorInfo {
        cb_size: u32,
        rc_monitor: Rect,
        rc_work: Rect,
        dw_flags: u32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetWindowRect(hwnd: *mut std::ffi::c_void, rect: *mut Rect) -> i32;
        fn SetWindowPos(
            hwnd: *mut std::ffi::c_void,
            hwnd_insert_after: *mut std::ffi::c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        fn IsZoomed(hwnd: *mut std::ffi::c_void) -> i32;
        fn MonitorFromWindow(hwnd: *mut std::ffi::c_void, dw_flags: u32) -> *mut std::ffi::c_void;
        fn GetMonitorInfoW(monitor: *mut std::ffi::c_void, info: *mut MonitorInfo) -> i32;
    }
    const SWP_NOZORDER: u32 = 0x0004;
    const SWP_NOACTIVATE: u32 = 0x0010;
    const MONITOR_DEFAULTTONEAREST: u32 = 2;

    let ptr = hwnd as *mut std::ffi::c_void;
    unsafe {
        if IsZoomed(ptr) == 0 {
            return;
        }
        let monitor = MonitorFromWindow(ptr, MONITOR_DEFAULTTONEAREST);
        if monitor.is_null() {
            return;
        }
        let mut info = MonitorInfo {
            cb_size: std::mem::size_of::<MonitorInfo>() as u32,
            rc_monitor: Rect { left: 0, top: 0, right: 0, bottom: 0 },
            rc_work: Rect { left: 0, top: 0, right: 0, bottom: 0 },
            dw_flags: 0,
        };
        if GetMonitorInfoW(monitor, &mut info as *mut MonitorInfo) == 0 {
            return;
        }
        let mut current = Rect { left: 0, top: 0, right: 0, bottom: 0 };
        if GetWindowRect(ptr, &mut current as *mut Rect) == 0 {
            return;
        }
        // 已经对齐工作区则不再调整，避免与系统来回抢尺寸
        if current.left == info.rc_work.left
            && current.top == info.rc_work.top
            && current.right == info.rc_work.right
            && current.bottom == info.rc_work.bottom
        {
            return;
        }
        SetWindowPos(
            ptr,
            std::ptr::null_mut(),
            info.rc_work.left,
            info.rc_work.top,
            info.rc_work.right - info.rc_work.left,
            info.rc_work.bottom - info.rc_work.top,
            SWP_NOZORDER | SWP_NOACTIVATE,
        );
    }
}

/// 按当前窗口状态刷新圆角形状：Win11 用 DWM，Win10 用窗口区域。
#[cfg(windows)]
fn refresh_window_shape(hwnd: isize, maximized: bool, scale_factor: f64) {
    // tao 会在状态变化时还原窗口样式，先确保无边框
    ensure_borderless(hwnd);
    // 最大化时对齐工作区，避免任务栏盖住底部播放条
    fit_maximized_to_work_area(hwnd);

    let dwm_rounded = apply_rounded_corners(hwnd);
    if dwm_rounded {
        // Win11 由 DWM 负责圆角；最大化时确保不残留旧区域
        if maximized {
            apply_rounded_region(hwnd, 0);
        }
        return;
    }
    let radius = if maximized {
        0
    } else {
        (WINDOW_CORNER_RADIUS * scale_factor).round() as i32
    };
    apply_rounded_region(hwnd, radius);
}

/// 清除系统保留的 CAPTION / THICKFRAME 样式位，避免窗口出现系统白边与 1px 白线。
#[cfg(windows)]
fn prepare_borderless_window(hwnd: isize) {
    #[link(name = "user32")]
    extern "system" {
        fn GetWindowLongW(hwnd: *mut std::ffi::c_void, n_index: i32) -> i32;
        fn SetWindowLongW(hwnd: *mut std::ffi::c_void, n_index: i32, dw_new_long: i32) -> i32;
        fn SetWindowPos(
            hwnd: *mut std::ffi::c_void,
            hwnd_insert_after: *mut std::ffi::c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
    }
    const GWL_STYLE: i32 = -16;
    const WS_CAPTION: i32 = 0x00C0_0000u32 as i32;
    const WS_THICKFRAME: i32 = 0x0004_0000;
    const WS_POPUP: i32 = 0x8000_0000u32 as i32;
    const SWP_FRAMECHANGED: u32 = 0x0020;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOZORDER: u32 = 0x0004;
    const SWP_NOACTIVATE: u32 = 0x0010;

    let ptr = hwnd as *mut std::ffi::c_void;
    unsafe {
        let style = GetWindowLongW(ptr, GWL_STYLE);
        let new_style = (style & !(WS_CAPTION | WS_THICKFRAME)) | WS_POPUP;
        SetWindowLongW(ptr, GWL_STYLE, new_style);
        SetWindowPos(
            ptr,
            std::ptr::null_mut(),
            0,
            0,
            0,
            0,
            SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
        );
    }
}

#[tauri::command]
fn apply_window_round_corners(window: tauri::Window) {
    #[cfg(windows)]
    if let Ok(hwnd) = window.hwnd() {
        let hwnd = hwnd.0 as isize;
        prepare_borderless_window(hwnd);
        refresh_window_shape(
            hwnd,
            window.is_maximized().unwrap_or(false),
            window.scale_factor().unwrap_or(1.0),
        );
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            if let Some(main) = app.get_webview_window("main") {
                #[cfg(windows)]
                if let Ok(hwnd) = main.hwnd() {
                    let hwnd = hwnd.0 as isize;
                    prepare_borderless_window(hwnd);
                    refresh_window_shape(
                        hwnd,
                        main.is_maximized().unwrap_or(false),
                        main.scale_factor().unwrap_or(1.0),
                    );
                }
            }
            Ok(())
        })
        // 尺寸或缩放变化后区域不会自动跟随，需要重新裁剪圆角
        .on_window_event(|window, event| {
            #[cfg(windows)]
            if matches!(
                event,
                tauri::WindowEvent::Resized(_)
                    | tauri::WindowEvent::ScaleFactorChanged { .. }
                    | tauri::WindowEvent::Focused(true)
            ) {
                if let Ok(hwnd) = window.hwnd() {
                    refresh_window_shape(
                        hwnd.0 as isize,
                        window.is_maximized().unwrap_or(false),
                        window.scale_factor().unwrap_or(1.0),
                    );
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            select_audio_files,
            select_music_folder,
            load_library_state,
            save_library_state,
            apply_window_round_corners
        ])
        .run(tauri::generate_context!())
        .expect("error while running Aura Music");
}
