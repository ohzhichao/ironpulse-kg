use eframe::egui::{self, Color32, CornerRadius, Pos2, Rect, Shape, Stroke, Vec2};

use crate::models::ExerciseArchetype;
use crate::theme::{self, AMBER, BG_INSET, EMERALD};

pub fn draw_archetype_diagram(
    ui: &mut egui::Ui,
    archetype: ExerciseArchetype,
    animated: bool,
    size: Vec2,
) {
    let (rect, _) = ui.allocate_exact_size(size, egui::Sense::hover());
    let painter = ui.painter_at(rect);

    painter.rect_filled(rect, CornerRadius::same(12), BG_INSET);
    painter.rect_stroke(
        rect,
        CornerRadius::same(12),
        Stroke::new(1.0, theme::BORDER_SUBTLE),
        egui::StrokeKind::Inside,
    );

    let time = if animated {
        ui.ctx().request_repaint_after(std::time::Duration::from_millis(33));
        ui.input(|i| i.time) as f32
    } else {
        0.0
    };

    let phase = (time * 3.0).sin();
    let bob = if animated { phase * 8.0 } else { 0.0 };
    let press = if animated { -phase.abs() * 14.0 } else { 0.0 };
    let pull = if animated { -phase.abs() * 16.0 } else { 0.0 };
    let curl = if animated { -phase.abs() * 14.0 } else { 0.0 };
    let pulse_scale = if animated { 1.0 + 0.14 * phase.abs() } else { 1.0 };

    let scale = (rect.width() / 400.0).min(rect.height() / 280.0);
    let offset_x = rect.min.x + (rect.width() - 400.0 * scale) * 0.5;
    let offset_y = rect.min.y + (rect.height() - 280.0 * scale) * 0.5;
    let pt = |x: f32, y: f32| -> Pos2 { Pos2::new(offset_x + x * scale, offset_y + y * scale) };
    let sw = |w: f32| -> f32 { (w * scale).max(1.2) };

    let figure = Color32::from_rgb(223, 229, 236);
    let bar = Color32::from_rgb(200, 209, 220);
    let plate = Color32::from_rgb(154, 166, 181);
    let rack = Color32::from_rgb(58, 67, 81);
    let rack_leg = Color32::from_rgb(79, 91, 109);
    let limb = Color32::from_rgb(185, 195, 207);

    painter.circle_filled(
        pt(200.0, 140.0),
        70.0 * scale * pulse_scale,
        Color32::from_rgba_unmultiplied(245, 166, 35, 18),
    );
    painter.line_segment([pt(36.0, 240.0), pt(364.0, 240.0)], Stroke::new(sw(2.0), rack));

    let draw_arrow = |from: Pos2, to: Pos2| {
        for sh in Shape::dashed_line(&[from, to], Stroke::new(sw(3.0), AMBER), 6.0 * scale, 4.0 * scale) {
            painter.add(sh);
        }
        let dir = (to - from).normalized();
        let perp = egui::vec2(-dir.y, dir.x);
        let tip = to;
        let p1 = to - dir * (9.0 * scale) + perp * (5.0 * scale);
        let p2 = to - dir * (9.0 * scale) - perp * (5.0 * scale);
        painter.add(Shape::convex_polygon(vec![tip, p1, p2], AMBER, Stroke::NONE));
    };

    match archetype {
        ExerciseArchetype::Squat => {
            painter.line_segment([pt(120.0, 92.0 + bob), pt(280.0, 92.0 + bob)], Stroke::new(sw(5.0), bar));
            painter.rect_filled(Rect::from_min_size(pt(108.0, 70.0 + bob), Vec2::new(12.0, 44.0) * scale), 3.0, plate);
            painter.rect_filled(Rect::from_min_size(pt(280.0, 70.0 + bob), Vec2::new(12.0, 44.0) * scale), 3.0, plate);
            painter.circle_filled(pt(196.0, 64.0 + bob), 14.0 * scale, figure);
            painter.line_segment([pt(192.0, 80.0 + bob), pt(176.0, 146.0 + bob)], Stroke::new(sw(18.0), figure));
            painter.line_segment([pt(188.0, 94.0 + bob), pt(158.0, 94.0 + bob)], Stroke::new(sw(8.0), limb));
            painter.line_segment([pt(204.0, 94.0 + bob), pt(236.0, 94.0 + bob)], Stroke::new(sw(8.0), limb));

            painter.line_segment([pt(174.0, 148.0 + bob * 0.5), pt(224.0, 166.0)], Stroke::new(sw(18.0 * pulse_scale), AMBER));
            painter.circle_filled(pt(174.0, 148.0 + bob * 0.5), 11.0 * scale, AMBER);
            painter.line_segment([pt(224.0, 166.0), pt(212.0, 232.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(210.0, 232.0), pt(234.0, 236.0)], Stroke::new(sw(9.0), figure));
            draw_arrow(pt(254.0, 176.0), pt(254.0, 126.0));
        }
        ExerciseArchetype::Hinge => {
            painter.circle_filled(pt(242.0, 84.0 + bob), 14.0 * scale, figure);
            painter.line_segment([pt(230.0, 96.0 + bob), pt(154.0, 134.0 + bob * 0.4)], Stroke::new(sw(18.0), figure));
            painter.line_segment([pt(218.0, 106.0 + bob), pt(216.0, 178.0 + bob)], Stroke::new(sw(9.0), limb));
            painter.line_segment([pt(166.0, 184.0 + bob), pt(266.0, 184.0 + bob)], Stroke::new(sw(5.0), bar));
            painter.circle_stroke(pt(166.0, 184.0 + bob), 18.0 * scale, Stroke::new(sw(6.0), plate));
            painter.circle_stroke(pt(266.0, 184.0 + bob), 18.0 * scale, Stroke::new(sw(6.0), plate));
            painter.circle_filled(pt(152.0, 136.0), 11.0 * scale * pulse_scale, AMBER);
            painter.line_segment([pt(150.0, 144.0), pt(164.0, 196.0)], Stroke::new(sw(8.0), AMBER));
            painter.line_segment([pt(156.0, 140.0), pt(176.0, 232.0)], Stroke::new(sw(14.0), figure));
            painter.line_segment([pt(174.0, 232.0), pt(202.0, 236.0)], Stroke::new(sw(9.0), figure));
            draw_arrow(pt(122.0, 152.0), pt(146.0, 102.0));
        }
        ExerciseArchetype::HorizontalPush => {
            painter.rect_filled(Rect::from_min_size(pt(108.0, 166.0), Vec2::new(168.0, 14.0) * scale), 4.0, rack);
            painter.line_segment([pt(126.0, 180.0), pt(126.0, 236.0)], Stroke::new(sw(8.0), rack_leg));
            painter.line_segment([pt(256.0, 180.0), pt(256.0, 236.0)], Stroke::new(sw(8.0), rack_leg));
            painter.circle_filled(pt(116.0, 144.0), 13.0 * scale, figure);
            painter.line_segment([pt(132.0, 152.0), pt(228.0, 154.0)], Stroke::new(sw(18.0), figure));
            painter.circle_filled(pt(166.0, 146.0), 14.0 * scale * pulse_scale, AMBER);
            painter.line_segment([pt(228.0, 156.0), pt(282.0, 172.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(282.0, 172.0), pt(286.0, 232.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(284.0, 232.0), pt(308.0, 236.0)], Stroke::new(sw(9.0), figure));

            painter.line_segment([pt(166.0, 144.0), pt(166.0, 84.0 + press)], Stroke::new(sw(11.0), figure));
            painter.line_segment([pt(124.0, 80.0 + press), pt(208.0, 80.0 + press)], Stroke::new(sw(5.0), bar));
            painter.rect_filled(Rect::from_min_size(pt(114.0, 62.0 + press), Vec2::new(10.0, 36.0) * scale), 3.0, plate);
            painter.rect_filled(Rect::from_min_size(pt(208.0, 62.0 + press), Vec2::new(10.0, 36.0) * scale), 3.0, plate);
            draw_arrow(pt(236.0, 128.0), pt(236.0, 74.0));
        }
        ExerciseArchetype::InclinePush => {
            painter.line_segment([pt(118.0, 108.0), pt(196.0, 176.0)], Stroke::new(sw(14.0), rack));
            painter.line_segment([pt(196.0, 176.0), pt(256.0, 176.0)], Stroke::new(sw(14.0), rack));
            painter.line_segment([pt(142.0, 130.0), pt(142.0, 236.0)], Stroke::new(sw(7.0), rack_leg));
            painter.line_segment([pt(238.0, 178.0), pt(238.0, 236.0)], Stroke::new(sw(7.0), rack_leg));
            painter.circle_filled(pt(122.0, 84.0), 13.0 * scale, figure);
            painter.line_segment([pt(134.0, 98.0), pt(194.0, 162.0)], Stroke::new(sw(18.0), figure));
            painter.circle_filled(pt(158.0, 116.0), 13.0 * scale * pulse_scale, AMBER);
            painter.line_segment([pt(196.0, 164.0), pt(264.0, 168.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(264.0, 168.0), pt(272.0, 232.0)], Stroke::new(sw(13.0), figure));

            painter.line_segment([pt(162.0, 114.0), pt(194.0, 64.0 + press)], Stroke::new(sw(11.0), figure));
            painter.rect_filled(Rect::from_min_size(pt(178.0, 52.0 + press), Vec2::new(32.0, 12.0) * scale), 4.0, plate);
            draw_arrow(pt(224.0, 108.0), pt(224.0, 56.0));
        }
        ExerciseArchetype::VerticalPush => {
            painter.circle_filled(pt(196.0, 96.0), 14.0 * scale, figure);
            painter.line_segment([pt(196.0, 114.0), pt(196.0, 174.0)], Stroke::new(sw(20.0), figure));
            painter.line_segment([pt(188.0, 174.0), pt(182.0, 234.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(204.0, 174.0), pt(210.0, 234.0)], Stroke::new(sw(13.0), figure));
            painter.circle_filled(pt(174.0, 118.0), 11.0 * scale * pulse_scale, AMBER);
            painter.circle_filled(pt(218.0, 118.0), 11.0 * scale * pulse_scale, AMBER);

            painter.line_segment([pt(174.0, 118.0), pt(162.0, 56.0 + press)], Stroke::new(sw(10.0), figure));
            painter.line_segment([pt(218.0, 118.0), pt(230.0, 56.0 + press)], Stroke::new(sw(10.0), figure));
            painter.line_segment([pt(126.0, 54.0 + press), pt(266.0, 54.0 + press)], Stroke::new(sw(5.0), bar));
            painter.rect_filled(Rect::from_min_size(pt(116.0, 38.0 + press), Vec2::new(10.0, 32.0) * scale), 3.0, plate);
            painter.rect_filled(Rect::from_min_size(pt(266.0, 38.0 + press), Vec2::new(10.0, 32.0) * scale), 3.0, plate);
            draw_arrow(pt(286.0, 112.0), pt(286.0, 58.0));
        }
        ExerciseArchetype::HorizontalPull => {
            painter.rect_filled(Rect::from_min_size(pt(108.0, 180.0), Vec2::new(134.0, 12.0) * scale), 4.0, rack);
            painter.line_segment([pt(126.0, 192.0), pt(126.0, 236.0)], Stroke::new(sw(7.0), rack_leg));
            painter.line_segment([pt(224.0, 192.0), pt(224.0, 236.0)], Stroke::new(sw(7.0), rack_leg));
            painter.rect_filled(Rect::from_min_size(pt(292.0, 76.0), Vec2::new(18.0, 160.0) * scale), 4.0, rack);
            painter.circle_filled(pt(290.0, 144.0), 9.0 * scale, plate);

            painter.circle_filled(pt(152.0, 94.0), 14.0 * scale, figure);
            painter.line_segment([pt(150.0, 110.0), pt(146.0, 172.0)], Stroke::new(sw(20.0), figure));
            painter.line_segment([pt(150.0, 172.0), pt(248.0, 166.0)], Stroke::new(sw(14.0), figure));
            painter.line_segment([pt(142.0, 118.0), pt(140.0, 156.0)], Stroke::new(sw(12.0 * pulse_scale), AMBER));

            painter.line_segment([pt(290.0, 144.0), pt(208.0 + pull, 144.0)], Stroke::new(sw(3.0), plate));
            painter.line_segment([pt(154.0, 118.0), pt(184.0 + pull * 0.5, 148.0)], Stroke::new(sw(10.0), figure));
            painter.line_segment([pt(184.0 + pull * 0.5, 148.0), pt(210.0 + pull, 144.0)], Stroke::new(sw(10.0), figure));
            draw_arrow(pt(254.0, 120.0), pt(198.0, 120.0));
        }
        ExerciseArchetype::VerticalPull => {
            painter.line_segment([pt(108.0, 44.0), pt(292.0, 44.0)], Stroke::new(sw(6.0), plate));
            painter.circle_filled(pt(200.0, 96.0 + bob), 13.0 * scale, figure);
            painter.line_segment([pt(200.0, 112.0 + bob), pt(200.0, 176.0 + bob)], Stroke::new(sw(20.0), figure));
            painter.line_segment([pt(192.0, 176.0 + bob), pt(192.0, 224.0 + bob)], Stroke::new(sw(12.0), figure));
            painter.line_segment([pt(208.0, 176.0 + bob), pt(208.0, 224.0 + bob)], Stroke::new(sw(12.0), figure));
            painter.line_segment([pt(186.0, 118.0 + bob), pt(192.0, 152.0 + bob)], Stroke::new(sw(10.0 * pulse_scale), AMBER));
            painter.line_segment([pt(214.0, 118.0 + bob), pt(208.0, 152.0 + bob)], Stroke::new(sw(10.0 * pulse_scale), AMBER));
            painter.line_segment([pt(186.0, 116.0 + bob), pt(154.0, 46.0)], Stroke::new(sw(10.0), figure));
            painter.line_segment([pt(214.0, 116.0 + bob), pt(246.0, 46.0)], Stroke::new(sw(10.0), figure));
            draw_arrow(pt(276.0, 144.0), pt(276.0, 82.0));
        }
        ExerciseArchetype::Lunge => {
            painter.circle_filled(pt(192.0, 64.0 + bob), 14.0 * scale, figure);
            painter.line_segment([pt(192.0, 80.0 + bob), pt(192.0, 140.0 + bob)], Stroke::new(sw(19.0), figure));
            painter.line_segment([pt(190.0, 88.0 + bob), pt(190.0, 144.0 + bob)], Stroke::new(sw(9.0), limb));
            painter.rect_filled(Rect::from_min_size(pt(176.0, 144.0 + bob), Vec2::new(28.0, 12.0) * scale), 4.0, plate);

            painter.line_segment([pt(196.0, 142.0 + bob), pt(252.0, 148.0)], Stroke::new(sw(14.0 * pulse_scale), AMBER));
            painter.line_segment([pt(252.0, 148.0), pt(252.0, 232.0)], Stroke::new(sw(14.0), AMBER));
            painter.line_segment([pt(252.0, 232.0), pt(276.0, 236.0)], Stroke::new(sw(9.0), figure));
            painter.line_segment([pt(186.0, 142.0 + bob), pt(148.0, 192.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(148.0, 192.0), pt(116.0, 228.0)], Stroke::new(sw(13.0), figure));
            draw_arrow(pt(286.0, 168.0), pt(286.0, 112.0));
        }
        ExerciseArchetype::ArmCurl => {
            painter.circle_filled(pt(188.0, 66.0), 14.0 * scale, figure);
            painter.line_segment([pt(188.0, 84.0), pt(188.0, 156.0)], Stroke::new(sw(20.0), figure));
            painter.line_segment([pt(182.0, 156.0), pt(178.0, 232.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(196.0, 156.0), pt(202.0, 232.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(194.0, 94.0), pt(196.0, 138.0)], Stroke::new(sw(13.0 * pulse_scale), AMBER));
            painter.line_segment([pt(196.0, 138.0), pt(236.0, 106.0 + curl)], Stroke::new(sw(10.0), figure));
            painter.rect_filled(Rect::from_min_size(pt(224.0, 96.0 + curl), Vec2::new(26.0, 12.0) * scale), 4.0, plate);
            draw_arrow(pt(252.0, 162.0), pt(252.0, 96.0));
        }
        ExerciseArchetype::TricepExt => {
            painter.rect_filled(Rect::from_min_size(pt(266.0, 42.0), Vec2::new(20.0, 196.0) * scale), 4.0, rack);
            painter.circle_filled(pt(152.0, 74.0), 14.0 * scale, figure);
            painter.line_segment([pt(152.0, 92.0), pt(156.0, 164.0)], Stroke::new(sw(20.0), figure));
            painter.line_segment([pt(150.0, 164.0), pt(146.0, 232.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(162.0, 164.0), pt(168.0, 232.0)], Stroke::new(sw(13.0), figure));
            painter.line_segment([pt(162.0, 100.0), pt(166.0, 136.0)], Stroke::new(sw(12.0 * pulse_scale), AMBER));
            painter.line_segment([pt(266.0, 62.0), pt(216.0, 128.0 - curl)], Stroke::new(sw(3.0), plate));
            painter.line_segment([pt(166.0, 136.0), pt(216.0, 148.0 - curl)], Stroke::new(sw(10.0), figure));
            draw_arrow(pt(232.0, 118.0), pt(232.0, 176.0));
        }
        ExerciseArchetype::CorePlank => {
            painter.circle_filled(pt(116.0, 156.0 + bob * 0.5), 13.0 * scale, figure);
            painter.line_segment([pt(132.0, 164.0 + bob * 0.5), pt(232.0, 182.0 + bob * 0.5)], Stroke::new(sw(17.0), figure));
            painter.line_segment([pt(232.0, 182.0 + bob * 0.5), pt(308.0, 228.0)], Stroke::new(sw(15.0), figure));
            painter.line_segment([pt(160.0, 172.0 + bob * 0.5), pt(212.0, 180.0 + bob * 0.5)], Stroke::new(sw(16.0 * pulse_scale), AMBER));
            painter.line_segment([pt(132.0, 168.0 + bob * 0.5), pt(130.0, 228.0)], Stroke::new(sw(10.0), figure));
            painter.line_segment([pt(130.0, 228.0), pt(158.0, 232.0)], Stroke::new(sw(10.0), figure));
            for sh in Shape::dashed_line(&[pt(126.0, 142.0), pt(310.0, 206.0)], Stroke::new(sw(2.5), EMERALD), 5.0 * scale, 4.0 * scale) {
                painter.add(sh);
            }
        }
        ExerciseArchetype::LegRaise => {
            painter.line_segment([pt(120.0, 42.0), pt(220.0, 42.0)], Stroke::new(sw(6.0), plate));
            painter.line_segment([pt(152.0, 94.0), pt(148.0, 44.0)], Stroke::new(sw(9.0), figure));
            painter.line_segment([pt(174.0, 94.0), pt(178.0, 44.0)], Stroke::new(sw(9.0), figure));
            painter.circle_filled(pt(163.0, 76.0), 13.0 * scale, figure);
            painter.line_segment([pt(163.0, 92.0), pt(163.0, 148.0)], Stroke::new(sw(19.0), figure));
            painter.circle_filled(pt(166.0, 138.0), 13.0 * scale * pulse_scale, AMBER);
            painter.line_segment([pt(166.0, 150.0), pt(248.0, 142.0 + curl)], Stroke::new(sw(14.0), figure));
            draw_arrow(pt(240.0, 208.0), pt(254.0, 152.0));
        }
    }
}
