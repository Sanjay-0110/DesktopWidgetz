// Everything the App shortcut widget needs from Rust:
//   * `open_app`  starts a program (an .exe or a Start-menu shortcut .lnk).
//   * `app_icon`  gets the program's real icon from Windows and saves it as a .png,
//                 so the widget can show it like a normal picture.

use std::hash::{Hash, Hasher};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

/// Starts the app at `path`. We hand it to Windows Explorer, which knows how to open
/// .exe files, .lnk shortcuts and even folders, exactly like double-clicking them.
#[tauri::command]
pub fn open_app(path: String) -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg(&path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Couldn't open {path}: {e}"))
}

/// Returns the path of a .png with the app's icon, making it the first time.
/// Icons are kept in Widgetzz's cache folder, named after a "hash" (a short fingerprint)
/// of the app's path, so each app is only looked up once.
#[tauri::command]
pub fn app_icon(app: AppHandle, path: String) -> Result<String, String> {
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    path.to_lowercase().hash(&mut hasher);
    let dir: PathBuf = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("icons");
    let file = dir.join(format!("{:016x}.png", hasher.finish()));

    if !file.exists() {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let (width, height, rgba) = icon_pixels(&path)?;
        let (width, height, rgba) = trim_empty_edges(width, height, rgba);
        save_png(&file, width, height, &rgba)?;
    }
    Ok(file.to_string_lossy().into_owned())
}

/// Writes RGBA pixels (red, green, blue, alpha: 4 bytes per pixel) to a .png file.
fn save_png(file: &PathBuf, width: u32, height: u32, rgba: &[u8]) -> Result<(), String> {
    let out = std::fs::File::create(file).map_err(|e| e.to_string())?;
    let mut encoder = png::Encoder::new(std::io::BufWriter::new(out), width, height);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
    writer.write_image_data(rgba).map_err(|e| e.to_string())
}

/// Windows gives us a 256×256 picture, but older apps only have a small icon,
/// which then sits in the top-left corner with empty space around it.
/// This cuts the picture down to the square that actually has something in it.
fn trim_empty_edges(width: u32, height: u32, rgba: Vec<u8>) -> (u32, u32, Vec<u8>) {
    let (mut right, mut bottom) = (0u32, 0u32);
    for y in 0..height {
        for x in 0..width {
            if rgba[((y * width + x) * 4 + 3) as usize] > 0 {
                right = right.max(x + 1);
                bottom = bottom.max(y + 1);
            }
        }
    }
    let side = right.max(bottom);
    if side == 0 || side >= width {
        return (width, height, rgba); // nothing to trim
    }
    let mut out = Vec::with_capacity((side * side * 4) as usize);
    for y in 0..side {
        let start = ((y * width) * 4) as usize;
        out.extend_from_slice(&rgba[start..start + (side * 4) as usize]);
    }
    (side, side, out)
}

/// Asks Windows for the app's "jumbo" (256×256) icon, the same one File Explorer shows
/// in its biggest view, and returns its pixels.
/// This talks to the Windows API directly, so it's marked `unsafe`: Rust can't check
/// these calls for us, so we must free every Windows object we get (the Delete/Destroy calls).
#[cfg(windows)]
fn icon_pixels(path: &str) -> Result<(u32, u32, Vec<u8>), String> {
    use windows::core::PCWSTR;
    use windows::Win32::Graphics::Gdi::{
        CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HGDIOBJ,
    };
    use windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES;
    use windows::Win32::UI::Controls::{IImageList, ILD_TRANSPARENT};
    use windows::Win32::UI::Shell::{
        SHGetFileInfoW, SHGetImageList, SHFILEINFOW, SHGFI_SYSICONINDEX, SHIL_JUMBO,
    };
    use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, ICONINFO};

    // Windows wants text as UTF-16 ending with a 0.
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();

    unsafe {
        // 1. Which icon does this file use? Windows answers with a number in its icon list.
        let mut info = SHFILEINFOW::default();
        let found = SHGetFileInfoW(
            PCWSTR(wide.as_ptr()),
            FILE_FLAGS_AND_ATTRIBUTES(0),
            Some(&mut info),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_SYSICONINDEX,
        );
        if found == 0 {
            return Err(format!("Windows has no icon for {path}"));
        }

        // 2. Take that icon from the list of 256×256 icons.
        let list: IImageList = SHGetImageList(SHIL_JUMBO as i32).map_err(|e| e.to_string())?;
        let icon = list.GetIcon(info.iIcon, ILD_TRANSPARENT.0).map_err(|e| e.to_string())?;

        // 3. Copy its pixels out.
        let mut parts = ICONINFO::default();
        let got_parts = GetIconInfo(icon, &mut parts);
        if got_parts.is_err() {
            let _ = DestroyIcon(icon);
            return Err("Couldn't read the icon".into());
        }
        let mut bitmap = BITMAP::default();
        GetObjectW(
            HGDIOBJ(parts.hbmColor.0),
            std::mem::size_of::<BITMAP>() as i32,
            Some(&mut bitmap as *mut BITMAP as *mut _),
        );
        let (width, height) = (bitmap.bmWidth, bitmap.bmHeight);

        let mut header = BITMAPINFO::default();
        header.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width,
            biHeight: -height, // negative = rows go top to bottom
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        };
        let mut pixels = vec![0u8; (width * height * 4) as usize];
        let dc = CreateCompatibleDC(None);
        GetDIBits(
            dc,
            parts.hbmColor,
            0,
            height as u32,
            Some(pixels.as_mut_ptr() as *mut _),
            &mut header,
            DIB_RGB_COLORS,
        );

        // 4. Tidy up the Windows objects.
        let _ = DeleteDC(dc);
        let _ = DeleteObject(parts.hbmColor.into());
        let _ = DeleteObject(parts.hbmMask.into());
        let _ = DestroyIcon(icon);

        // Windows stores pixels as blue-green-red-alpha; PNG wants red-green-blue-alpha.
        for pixel in pixels.chunks_exact_mut(4) {
            pixel.swap(0, 2);
        }
        // Very old icons have no transparency at all (alpha is 0 everywhere): make them solid.
        if pixels.chunks_exact(4).all(|p| p[3] == 0) {
            for pixel in pixels.chunks_exact_mut(4) {
                pixel[3] = 255;
            }
        }
        Ok((width as u32, height as u32, pixels))
    }
}

/// On other systems (only used when checking the code on Linux) there are no Windows icons.
#[cfg(not(windows))]
fn icon_pixels(path: &str) -> Result<(u32, u32, Vec<u8>), String> {
    Err(format!("App icons only work on Windows ({path})"))
}
