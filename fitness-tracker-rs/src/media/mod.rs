mod diagrams;

use std::collections::HashMap;
use std::io::Cursor;
use std::time::{Duration, Instant};

use base64::Engine;
use eframe::egui::{self, ColorImage, CornerRadius, TextureHandle, TextureOptions, Vec2};
use image::codecs::gif::GifDecoder;
use image::AnimationDecoder;

use crate::models::{Exercise, ExerciseArchetype, ExerciseMediaItem, MediaType};
use crate::theme::{self, AMBER, EMERALD, TEXT_PRIMARY, TEXT_SECONDARY};

pub use diagrams::draw_archetype_diagram;

const BENCH_PRESS_JPG: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/bench-press.jpg"
));
const BENCH_PRESS_GIF: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/bench-press.gif"
));
const BARBELL_SQUAT_JPG: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/barbell-squat.jpg"
));
const BARBELL_SQUAT_GIF: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/barbell-squat.gif"
));
const BARBELL_ROW_JPG: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/barbell-row.jpg"
));
const BARBELL_ROW_GIF: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/barbell-row.gif"
));
const PUSH_UP_JPG: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/push-up.jpg"
));
const PUSH_UP_GIF: &[u8] = include_bytes!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/src/assets/exercises/push-up.gif"
));

pub fn built_in_still_bytes(src: &str) -> Option<&'static [u8]> {
    match src {
        "/exercises/bench-press.jpg" => Some(BENCH_PRESS_JPG),
        "/exercises/barbell-squat.jpg" => Some(BARBELL_SQUAT_JPG),
        "/exercises/barbell-row.jpg" => Some(BARBELL_ROW_JPG),
        "/exercises/push-up.jpg" => Some(PUSH_UP_JPG),
        _ => None,
    }
}

pub fn built_in_gif_bytes(exercise_id: &str, primary_src: Option<&str>) -> Option<&'static [u8]> {
    if let Some(src) = primary_src {
        match src {
            "/exercises/bench-press.jpg" => return Some(BENCH_PRESS_GIF),
            "/exercises/barbell-squat.jpg" => return Some(BARBELL_SQUAT_GIF),
            "/exercises/barbell-row.jpg" => return Some(BARBELL_ROW_GIF),
            "/exercises/push-up.jpg" => return Some(PUSH_UP_GIF),
            _ => {}
        }
    }
    match exercise_id {
        "bb-bench-press" => Some(BENCH_PRESS_GIF),
        "bb-squat" => Some(BARBELL_SQUAT_GIF),
        "bb-row" => Some(BARBELL_ROW_GIF),
        "bw-pushup" | "bw-decline-pushup" => Some(PUSH_UP_GIF),
        _ => None,
    }
}

struct CachedGif {
    frames: Vec<(TextureHandle, u64)>,
    total_ms: u64,
}

enum CachedEntry {
    Still(TextureHandle),
    Gif(CachedGif),
    Failed,
}

pub struct MediaCache {
    entries: HashMap<String, CachedEntry>,
    start_instant: Instant,
}

impl Default for MediaCache {
    fn default() -> Self {
        Self {
            entries: HashMap::new(),
            start_instant: Instant::now(),
        }
    }
}

impl MediaCache {
    fn decode_data_uri(src: &str) -> Option<(Vec<u8>, bool)> {
        let rest = src.strip_prefix("data:")?;
        let (meta, payload) = rest.split_once(',')?;
        if !meta.contains("base64") {
            return None;
        }
        let is_gif = meta.contains("image/gif");
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(payload.trim())
            .ok()?;
        Some((bytes, is_gif))
    }

    fn load_still_texture(ctx: &egui::Context, key: &str, bytes: &[u8]) -> Option<TextureHandle> {
        let img = image::load_from_memory(bytes).ok()?;
        let rgba = img.to_rgba8();
        let size = [rgba.width() as usize, rgba.height() as usize];
        let color_image = ColorImage::from_rgba_unmultiplied(size, rgba.as_raw());
        Some(ctx.load_texture(key, color_image, TextureOptions::LINEAR))
    }

    fn load_gif_textures(ctx: &egui::Context, key: &str, bytes: &[u8]) -> Option<CachedGif> {
        let decoder = GifDecoder::new(Cursor::new(bytes)).ok()?;
        let frames = decoder.into_frames().collect_frames().ok()?;
        if frames.is_empty() {
            return None;
        }
        let mut out = Vec::with_capacity(frames.len());
        let mut total_ms: u64 = 0;
        for (idx, frame) in frames.into_iter().enumerate() {
            let (numer, denom) = frame.delay().numer_denom_ms();
            let raw_ms = if denom == 0 {
                100
            } else {
                ((numer as f64) / (denom as f64)).round() as u64
            };
            let delay_ms = raw_ms.max(40);
            total_ms += delay_ms;
            let buf = frame.into_buffer();
            let size = [buf.width() as usize, buf.height() as usize];
            let color_image = ColorImage::from_rgba_unmultiplied(size, buf.as_raw());
            let tex = ctx.load_texture(format!("{key}#{idx}"), color_image, TextureOptions::LINEAR);
            out.push((tex, delay_ms));
        }
        Some(CachedGif {
            frames: out,
            total_ms: total_ms.max(100),
        })
    }

    fn ensure_loaded(&mut self, ctx: &egui::Context, key: &str, bytes: &[u8], prefer_gif: bool) {
        if self.entries.contains_key(key) {
            return;
        }
        let entry = if prefer_gif {
            if let Some(gif) = Self::load_gif_textures(ctx, key, bytes) {
                CachedEntry::Gif(gif)
            } else if let Some(tex) = Self::load_still_texture(ctx, key, bytes) {
                CachedEntry::Still(tex)
            } else {
                CachedEntry::Failed
            }
        } else if let Some(tex) = Self::load_still_texture(ctx, key, bytes) {
            CachedEntry::Still(tex)
        } else {
            CachedEntry::Failed
        };
        self.entries.insert(key.to_string(), entry);
    }

    fn render_cached(&self, ui: &mut egui::Ui, key: &str, max_size: Vec2) -> bool {
        match self.entries.get(key) {
            Some(CachedEntry::Still(tex)) => {
                render_texture_fitted(ui, tex, max_size);
                true
            }
            Some(CachedEntry::Gif(gif)) => {
                let elapsed = self.start_instant.elapsed().as_millis() as u64 % gif.total_ms;
                let mut acc = 0_u64;
                let mut chosen = &gif.frames[0].0;
                let mut next_delay = gif.frames[0].1;
                for (tex, delay) in &gif.frames {
                    acc += *delay;
                    if elapsed < acc {
                        chosen = tex;
                        next_delay = (acc - elapsed).max(33);
                        break;
                    }
                }
                render_texture_fitted(ui, chosen, max_size);
                ui.ctx()
                    .request_repaint_after(Duration::from_millis(next_delay));
                true
            }
            _ => false,
        }
    }

    pub fn render_bytes(
        &mut self,
        ui: &mut egui::Ui,
        key: &str,
        bytes: &[u8],
        prefer_gif: bool,
        max_size: Vec2,
    ) -> bool {
        self.ensure_loaded(ui.ctx(), key, bytes, prefer_gif);
        self.render_cached(ui, key, max_size)
    }

    pub fn render_src(
        &mut self,
        ui: &mut egui::Ui,
        cache_key: &str,
        src: &str,
        prefer_gif: bool,
        max_size: Vec2,
    ) -> bool {
        if let Some(bytes) = built_in_still_bytes(src) {
            return self.render_bytes(ui, cache_key, bytes, false, max_size);
        }
        if self.entries.contains_key(cache_key) {
            return self.render_cached(ui, cache_key, max_size);
        }
        if let Some((bytes, is_gif)) = Self::decode_data_uri(src) {
            return self.render_bytes(ui, cache_key, &bytes, prefer_gif || is_gif, max_size);
        }
        if !src.starts_with("http://") && !src.starts_with("https://") && !src.starts_with('/') {
            if let Ok(bytes) = std::fs::read(src) {
                let is_gif = src.to_ascii_lowercase().ends_with(".gif");
                return self.render_bytes(ui, cache_key, &bytes, prefer_gif || is_gif, max_size);
            }
        }

        self.entries.insert(cache_key.to_string(), CachedEntry::Failed);
        false
    }
}

fn render_texture_fitted(ui: &mut egui::Ui, tex: &TextureHandle, max_size: Vec2) {
    let raw = tex.resolution_vec2();
    let scale = (max_size.x / raw.x.max(1.0))
        .min(max_size.y / raw.y.max(1.0))
        .min(2.0);
    let display_size = egui::vec2(raw.x * scale, raw.y * scale);
    let img = egui::Image::from_texture(egui::load::SizedTexture::new(tex.id(), display_size))
        .corner_radius(CornerRadius::same(10));
    ui.add(img);
}

pub fn render_exercise_media_drawer(
    ui: &mut egui::Ui,
    cache: &mut MediaCache,
    exercise: &Exercise,
    view_motion: &mut bool,
    on_attach_clicked: &mut bool,
) {
    theme::elevated_frame().show(ui, |ui| {
        ui.horizontal_wrapped(|ui| {
            if theme::pill_btn(ui, "Animated Motion", *view_motion).clicked() {
                *view_motion = true;
            }
            if theme::pill_btn(ui, "Still Picture", !*view_motion).clicked() {
                *view_motion = false;
            }
            if theme::ghost_btn(ui, "Attach Picture / GIF...", egui::vec2(0.0, 30.0)).clicked() {
                *on_attach_clicked = true;
            }
        });

        ui.add_space(8.0);

        let viewport_size = egui::vec2(ui.available_width().min(360.0), 220.0);
        let primary = exercise.media.first();
        let fallback_svg = exercise
            .media
            .iter()
            .find(|m| m.media_type == MediaType::Svg)
            .map(|m| ExerciseArchetype::from_str_code(&m.src))
            .or_else(|| {
                primary
                    .filter(|m| m.media_type == MediaType::Svg)
                    .map(|m| ExerciseArchetype::from_str_code(&m.src))
            })
            .unwrap_or_else(|| exercise.primary_muscle.default_archetype());

        ui.horizontal(|ui| {
            let mut rendered = false;
            if *view_motion {
                if let Some(item) = primary.filter(|m| m.media_type == MediaType::Gif) {
                    let key = format!("gif:{}:{}", exercise.id, item.src.len());
                    rendered = cache.render_src(ui, &key, &item.src, true, viewport_size);
                }
                if !rendered {
                    if let Some(gif_bytes) =
                        built_in_gif_bytes(&exercise.id, primary.map(|m| m.src.as_str()))
                    {
                        let key = format!("builtin_gif:{}", exercise.id);
                        rendered = cache.render_bytes(ui, &key, gif_bytes, true, viewport_size);
                    }
                }
                if !rendered {
                    draw_archetype_diagram(ui, fallback_svg, true, viewport_size);
                    rendered = true;
                }
            } else if let Some(item) =
                primary.filter(|m| m.media_type == MediaType::Image || m.media_type == MediaType::Gif)
            {
                let key = format!("still:{}:{}", exercise.id, item.src.len());
                rendered = cache.render_src(ui, &key, &item.src, false, viewport_size);
            }

            if !rendered {
                draw_archetype_diagram(ui, fallback_svg, *view_motion, viewport_size);
            }
        });

        ui.add_space(8.0);

        if !exercise.cues.is_empty() {
            ui.label(
                egui::RichText::new("HOW TO PERFORM")
                    .size(11.0)
                    .color(TEXT_SECONDARY)
                    .strong(),
            );
            for (idx, cue) in exercise.cues.iter().enumerate() {
                ui.horizontal_wrapped(|ui| {
                    ui.label(
                        egui::RichText::new(format!("{}.", idx + 1))
                            .color(EMERALD)
                            .strong(),
                    );
                    ui.label(egui::RichText::new(cue).color(TEXT_PRIMARY).size(13.0));
                });
            }
        }

        if let Some(ttf) = &exercise.talktofit {
            if !ttf.muscles.is_empty() {
                ui.add_space(6.0);
                ui.label(
                    egui::RichText::new("TARGET MUSCLES")
                        .size(11.0)
                        .color(TEXT_SECONDARY)
                        .strong(),
                );
                ui.horizontal_wrapped(|ui| {
                    for m in &ttf.muscles {
                        let pct = (m.share * 100.0).round() as i32;
                        theme::badge_chip(
                            ui,
                            &format!("{} {pct}%", m.name),
                            theme::EMERALD_SOFT,
                            EMERALD,
                        );
                    }
                });
            }
            if !ttf.mistakes.is_empty() {
                ui.add_space(6.0);
                ui.label(
                    egui::RichText::new("COMMON MISTAKES")
                        .size(11.0)
                        .color(AMBER)
                        .strong(),
                );
                for mistake in &ttf.mistakes {
                    ui.label(
                        egui::RichText::new(format!("• {} ({})", mistake.label, mistake.region))
                            .color(TEXT_PRIMARY)
                            .size(12.5),
                    );
                }
            }
        }

        if !exercise.common_mistake.trim().is_empty() {
            ui.add_space(6.0);
            theme::banner_frame(theme::AMBER_SOFT, AMBER.gamma_multiply(0.5)).show(ui, |ui| {
                ui.label(
                    egui::RichText::new("Avoid: ")
                        .color(AMBER)
                        .strong()
                        .size(12.5),
                );
                ui.label(
                    egui::RichText::new(&exercise.common_mistake)
                        .color(TEXT_PRIMARY)
                        .size(12.5),
                );
            });
        }
    });
}

pub fn attach_image_file_to_exercise(exercise: &mut Exercise) -> Result<bool, String> {
    let Some(path) = rfd::FileDialog::new()
        .add_filter("Images & GIFs", &["png", "jpg", "jpeg", "gif"])
        .pick_file()
    else {
        return Ok(false);
    };

    let bytes = std::fs::read(&path).map_err(|e| format!("Failed to read image: {e}"))?;
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("png")
        .to_ascii_lowercase();
    let (mime, media_type) = match ext.as_str() {
        "gif" => ("image/gif", MediaType::Gif),
        "jpg" | "jpeg" => ("image/jpeg", MediaType::Image),
        _ => ("image/png", MediaType::Image),
    };
    let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
    let data_uri = format!("data:{mime};base64,{encoded}");

    exercise.media.retain(|m| m.media_type == MediaType::Svg);
    exercise.media.insert(
        0,
        ExerciseMediaItem {
            media_type,
            src: data_uri,
            caption: Some(format!("{} form guide", exercise.name)),
        },
    );
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_media_assets_decode_cleanly() {
        for bytes in [BENCH_PRESS_JPG, BARBELL_SQUAT_JPG, BARBELL_ROW_JPG, PUSH_UP_JPG] {
            let img = image::load_from_memory(bytes).expect("valid embedded jpg");
            assert!(img.width() > 32 && img.height() > 32);
        }
        for bytes in [BENCH_PRESS_GIF, BARBELL_SQUAT_GIF, BARBELL_ROW_GIF, PUSH_UP_GIF] {
            let decoder = GifDecoder::new(Cursor::new(bytes)).expect("valid gif decoder");
            let frames = decoder.into_frames().collect_frames().expect("valid gif frames");
            assert!(!frames.is_empty());
        }
    }
}
