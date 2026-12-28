---
name: bento-grid-ui
description: >-
  สร้างหน้าแดชบอร์ดและเว็บแอปสไตล์ Bento Grid (High-Contrast Flat Widgets)
  ที่เน้นการจัดวางการ์ดสี่เหลี่ยม วงกลม และทรงแคปซูล (Pill) แยกสัดส่วนด้วยสีพื้นหลังที่ตัดกันชัดเจน
  (ขาว #FFFFFF vs ดำ #0A0A0A) บนฉากหลังสีเทาอ่อน (#D9DCE1) โดยไม่พึ่งพาเงา
---

# Bento Grid UI Design System

## เมื่อไหร่ควรใช้ (Use Cases)
- หน้า **Dashboard รายงานข้อมูล** ที่ต้องแสดงหลายมิติพร้อมกัน (ตัวเลข KPI, กราฟเส้นโค้ง Sparkline, กราฟแท่ง, วงแหวน Progress, ปฏิทิน, ตารางย่อ)
- ต้องการความชัดเจน อ่านง่าย คอนทราสต์สูง และขยายปรับขนาด (Responsive) บนมือถือ (iOS Safari / Android Chrome) และคอมพิวเตอร์ (Windows/macOS) ได้สะดวก

## หลักการออกแบบและกฎเหล็ก (Design Rules & Guardrails)
1. **Grid System:** ใช้ `display: grid` แบ่งคอลัมน์ยืดหยุ่น (เช่น 4 คอลัมน์บนเดสก์ท็อป, 1–2 คอลัมน์บนมือถือ) และคุมช่องไฟ (`gap`) ให้เท่ากันทั้งแนวตั้งและแนวนอน (`16px`)
2. **Border Radius:** ใช้ความโค้งมนมาก (`24px`–`32px` สำหรับการ์ด, `9999px` สำหรับทรงแคปซูล Pill และวงกลม)
3. **Color Palette (High Contrast Flat):** คุมโทนพื้นหลังการ์ดด้วยสีขาว (`#FFFFFF`) และสีดำ (`#0A0A0A`) บนฉากหลังสีเทาอ่อน (`#D9DCE1`) แล้วเติมสี Accent (เขียว `#22C55E`, ส้มแดง `#FF5A45`, ม่วง `#9B8CFF`) เฉพาะจุดสำคัญ เช่น กราฟ จุดสถานะ หรือไอคอน
4. **No Borders / No Shadows:** ห้ามใส่เส้นขอบ (`border: none`) หรือเงาฟุ้ง (`box-shadow: none`) การแบ่งสัดส่วนใช้ความต่างของสีพื้นหลังและช่องไฟเท่านั้น
5. **Typography & Micro-visuals:** ใช้ฟอนต์ `Sarabun` / `TH Sarabun New` สำหรับข้อความภาษาไทย ร่วมกับ `tabular-nums` สำหรับตัวเลข และใช้ SVG/Canvas ขนาดเล็กสำหรับกราฟและไอคอนเส้นบาง

## Design Tokens & Base CSS

```css
:root {
  --bg-canvas: #d9dce1;
  --card-light: #ffffff;
  --card-dark: #0a0a0a;
  --text-light: #ffffff;
  --text-dark: #111111;
  --accent-green: #22c55e;
  --accent-coral: #ff5a45;
  --accent-purple: #9b8cff;
}
.bento-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  padding: 20px;
  background: var(--bg-canvas);
}
@media (max-width: 1024px) {
  .bento-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 640px) {
  .bento-grid { grid-template-columns: 1fr; }
}
.bento-card {
  border-radius: 28px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  border: none;
  box-shadow: none;
}
.bento-card.light { background: var(--card-light); color: var(--text-dark); }
.bento-card.dark  { background: var(--card-dark);  color: var(--text-light); }
.bento-card.pill  { border-radius: 9999px; flex-direction: row; align-items: center; }
.col-span-2 { grid-column: span 2; }
.row-span-2 { grid-row: span 2; }
```
