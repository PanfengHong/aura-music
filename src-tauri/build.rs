fn main() {
    // 图标文件变化时强制重跑 tauri_build，确保新图标嵌入 exe 资源
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
