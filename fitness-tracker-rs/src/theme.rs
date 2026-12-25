use eframe::egui::{self, Color32, CornerRadius, FontId, Margin, Stroke, Vec2};

pub const BG_APP: Color32 = Color32::from_rgb(20, 23, 28);
pub const BG_SURFACE: Color32 = Color32::from_rgb(29, 33, 40);
pub const BG_ELEVATED: Color32 = Color32::from_rgb(37, 42, 51);
pub const BG_BUTTON: Color32 = Color32::from_rgb(47, 53, 64);
pub const BG_INSET: Color32 = Color32::from_rgb(22, 25, 31);

const fn rgba_const(r: u8, g: u8, b: u8, a: u8) -> Color32 {
    let pr = ((r as u16 * a as u16 + 127) / 255) as u8;
    let pg = ((g as u16 * a as u16 + 127) / 255) as u8;
    let pb = ((b as u16 * a as u16 + 127) / 255) as u8;
    Color32::from_rgba_premultiplied(pr, pg, pb, a)
}

pub const BORDER_SUBTLE: Color32 = rgba_const(255, 255, 255, 24);
pub const BORDER_STRONG: Color32 = rgba_const(255, 255, 255, 48);

pub const TEXT_PRIMARY: Color32 = Color32::from_rgb(242, 245, 248);
pub const TEXT_SECONDARY: Color32 = Color32::from_rgb(174, 183, 196);
pub const TEXT_MUTED: Color32 = Color32::from_rgb(122, 132, 148);

pub const EMERALD: Color32 = Color32::from_rgb(39, 191, 121);
pub const EMERALD_DARK: Color32 = Color32::from_rgb(23, 122, 78);
pub const EMERALD_SOFT: Color32 = rgba_const(39, 191, 121, 36);

pub const AMBER: Color32 = Color32::from_rgb(245, 166, 35);
pub const AMBER_SOFT: Color32 = rgba_const(245, 166, 35, 38);

pub const INFO: Color32 = Color32::from_rgb(61, 161, 235);
pub const INFO_SOFT: Color32 = rgba_const(61, 161, 235, 38);

pub const DANGER: Color32 = Color32::from_rgb(232, 78, 64);

pub fn apply_ironpulse_theme(ctx: &egui::Context) {
    ctx.set_theme(egui::Theme::Dark);
    ctx.all_styles_mut(|style| {
        let mut visuals = egui::Visuals::dark();

        visuals.panel_fill = BG_APP;
        visuals.window_fill = BG_SURFACE;
        visuals.faint_bg_color = BG_INSET;
        visuals.extreme_bg_color = BG_INSET;
        visuals.override_text_color = Some(TEXT_PRIMARY);
        visuals.window_stroke = Stroke::new(1.0, BORDER_STRONG);
        visuals.window_corner_radius = CornerRadius::same(16);
        visuals.selection.bg_fill = EMERALD_SOFT;
        visuals.selection.stroke = Stroke::new(1.2, EMERALD);

        visuals.widgets.noninteractive.bg_fill = BG_SURFACE;
        visuals.widgets.noninteractive.weak_bg_fill = BG_SURFACE;
        visuals.widgets.noninteractive.bg_stroke = Stroke::new(1.0, BORDER_SUBTLE);
        visuals.widgets.noninteractive.fg_stroke = Stroke::new(1.0, TEXT_PRIMARY);
        visuals.widgets.noninteractive.corner_radius = CornerRadius::same(10);

        visuals.widgets.inactive.bg_fill = BG_BUTTON;
        visuals.widgets.inactive.weak_bg_fill = BG_BUTTON;
        visuals.widgets.inactive.bg_stroke = Stroke::new(1.0, BORDER_SUBTLE);
        visuals.widgets.inactive.fg_stroke = Stroke::new(1.0, TEXT_PRIMARY);
        visuals.widgets.inactive.corner_radius = CornerRadius::same(10);

        visuals.widgets.hovered.bg_fill = Color32::from_rgb(58, 66, 80);
        visuals.widgets.hovered.weak_bg_fill = Color32::from_rgb(58, 66, 80);
        visuals.widgets.hovered.bg_stroke = Stroke::new(1.2, BORDER_STRONG);
        visuals.widgets.hovered.fg_stroke = Stroke::new(1.5, TEXT_PRIMARY);
        visuals.widgets.hovered.corner_radius = CornerRadius::same(10);

        visuals.widgets.active.bg_fill = EMERALD_DARK;
        visuals.widgets.active.weak_bg_fill = EMERALD_DARK;
        visuals.widgets.active.bg_stroke = Stroke::new(1.2, EMERALD);
        visuals.widgets.active.fg_stroke = Stroke::new(1.5, TEXT_PRIMARY);
        visuals.widgets.active.corner_radius = CornerRadius::same(10);

        style.visuals = visuals;
        style.spacing.item_spacing = egui::vec2(8.0, 8.0);
        style.spacing.button_padding = egui::vec2(12.0, 7.0);
        style.spacing.window_margin = Margin::same(16);
    });
}

pub fn card_frame() -> egui::Frame {
    egui::Frame::new()
        .fill(BG_SURFACE)
        .stroke(Stroke::new(1.0, BORDER_SUBTLE))
        .corner_radius(CornerRadius::same(14))
        .inner_margin(Margin::same(14))
}

pub fn elevated_frame() -> egui::Frame {
    egui::Frame::new()
        .fill(BG_ELEVATED)
        .stroke(Stroke::new(1.0, BORDER_SUBTLE))
        .corner_radius(CornerRadius::same(12))
        .inner_margin(Margin::same(12))
}

pub fn inset_frame() -> egui::Frame {
    egui::Frame::new()
        .fill(BG_INSET)
        .stroke(Stroke::new(1.0, BORDER_SUBTLE))
        .corner_radius(CornerRadius::same(10))
        .inner_margin(Margin::same(10))
}

pub fn banner_frame(fill: Color32, border: Color32) -> egui::Frame {
    egui::Frame::new()
        .fill(fill)
        .stroke(Stroke::new(1.0, border))
        .corner_radius(CornerRadius::same(12))
        .inner_margin(Margin::symmetric(12, 9))
}

pub fn primary_btn(ui: &mut egui::Ui, label: &str, min_size: Vec2) -> egui::Response {
    let text = egui::RichText::new(label)
        .color(Color32::from_rgb(10, 20, 15))
        .strong();
    let btn = egui::Button::new(text)
        .fill(EMERALD)
        .stroke(Stroke::new(1.0, EMERALD_DARK))
        .corner_radius(CornerRadius::same(10))
        .min_size(min_size);
    ui.add(btn)
}

pub fn secondary_btn(ui: &mut egui::Ui, label: &str, min_size: Vec2) -> egui::Response {
    let text = egui::RichText::new(label).color(TEXT_PRIMARY).strong();
    let btn = egui::Button::new(text)
        .fill(BG_BUTTON)
        .stroke(Stroke::new(1.0, BORDER_SUBTLE))
        .corner_radius(CornerRadius::same(10))
        .min_size(min_size);
    ui.add(btn)
}

pub fn ghost_btn(ui: &mut egui::Ui, label: &str, min_size: Vec2) -> egui::Response {
    let text = egui::RichText::new(label).color(TEXT_SECONDARY);
    let btn = egui::Button::new(text)
        .fill(BG_ELEVATED)
        .stroke(Stroke::new(1.0, BORDER_SUBTLE))
        .corner_radius(CornerRadius::same(10))
        .min_size(min_size);
    ui.add(btn)
}

pub fn amber_btn(ui: &mut egui::Ui, label: &str, min_size: Vec2) -> egui::Response {
    let text = egui::RichText::new(label).color(AMBER).strong();
    let btn = egui::Button::new(text)
        .fill(AMBER_SOFT)
        .stroke(Stroke::new(1.0, AMBER))
        .corner_radius(CornerRadius::same(10))
        .min_size(min_size);
    ui.add(btn)
}

pub fn danger_btn(ui: &mut egui::Ui, label: &str, min_size: Vec2) -> egui::Response {
    let text = egui::RichText::new(label).color(Color32::WHITE).strong();
    let btn = egui::Button::new(text)
        .fill(DANGER)
        .stroke(Stroke::new(1.0, DANGER))
        .corner_radius(CornerRadius::same(10))
        .min_size(min_size);
    ui.add(btn)
}

pub fn pill_btn(ui: &mut egui::Ui, label: &str, active: bool) -> egui::Response {
    let (fill, border, text_color) = if active {
        (EMERALD_SOFT, EMERALD, EMERALD)
    } else {
        (BG_ELEVATED, BORDER_SUBTLE, TEXT_SECONDARY)
    };
    let text = egui::RichText::new(label).color(text_color).size(13.0).strong();
    let btn = egui::Button::new(text)
        .fill(fill)
        .stroke(Stroke::new(1.0, border))
        .corner_radius(CornerRadius::same(20))
        .min_size(egui::vec2(0.0, 30.0));
    ui.add(btn)
}

pub fn badge_chip(ui: &mut egui::Ui, label: &str, fill: Color32, text_color: Color32) {
    egui::Frame::new()
        .fill(fill)
        .stroke(Stroke::new(1.0, text_color.gamma_multiply(0.35)))
        .corner_radius(CornerRadius::same(16))
        .inner_margin(Margin::symmetric(9, 4))
        .show(ui, |ui| {
            ui.label(
                egui::RichText::new(label)
                    .color(text_color)
                    .size(12.0)
                    .strong(),
            );
        });
}

pub fn progress_bar(ui: &mut egui::Ui, fraction: f32, fill: Color32, height: f32) {
    let width = ui.available_width().max(60.0);
    let (rect, _) = ui.allocate_exact_size(egui::vec2(width, height), egui::Sense::hover());
    let painter = ui.painter();
    painter.rect_filled(rect, CornerRadius::same(6), BG_INSET);
    let clamped = fraction.clamp(0.0, 1.0);
    if clamped > 0.0 {
        let fill_rect = egui::Rect::from_min_size(
            rect.min,
            egui::vec2((rect.width() * clamped).max(height * 0.6), rect.height()),
        );
        painter.rect_filled(fill_rect, CornerRadius::same(6), fill);
    }
}

pub fn mono_heading(ui: &mut egui::Ui, text: impl Into<String>, size: f32, color: Color32) {
    ui.label(
        egui::RichText::new(text)
            .font(FontId::monospace(size))
            .color(color)
            .strong(),
    );
}
