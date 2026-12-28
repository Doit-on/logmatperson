---
name: neumorphism-soft-ui
description: >-
  สร้างหน้า UI สไตล์ Neumorphism (Soft UI) ที่เน้นความนูนและหลุมลึกเสมือนขึ้นรูปจากแผ่นวัสดุเดียวกัน
  โดยใช้สีพื้นหลังเดียวกับตัวการ์ด (#E9EDED) และสร้างมิติด้วยเงาสองทิศทาง (Dual Shadows)
  และเงายุบลง (Inset Shadows) พร้อมสี Accent ส้มแดง (#F25939)
---

# Neumorphism / Soft UI Design System

## เมื่อไหร่ควรใช้ (Use Cases)
- หน้า **ควบคุมที่มีปุ่มไม่เยอะ** (เช่น แผงควบคุมสถานะ, ตัวจับเวลา, หน้าสรุปงาน/Meeting Assistant, หน้าเข้าสู่ระบบ, การ์ดแสดง Progress)
- หน้าโต้ตอบที่ต้องการสัมผัสแบบปุ่มกดจริง (Tactile & Soft Aesthetic)

## หลักการออกแบบและกฎเหล็ก (Design Rules & Guardrails)
1. **Single Base Color:** พื้นหลัง การ์ด และปุ่ม ต้องใช้สีเทาอมขาว/ครีมโทนเดียวกัน (`#E9EDED`) ห้ามใช้สีพื้นหลังการ์ดที่ตัดกับฉากหลัง
2. **Dual Shadows (นูนออก):** ใส่ `box-shadow` 2 ชั้น คือ เงาสีอ่อน/ขาวที่มุมซ้ายบน (`-x -y`) และเงาสีเทาเข้มที่มุมขวาล่าง (`+x +y`)
3. **Inset Shadows (ยุบลง):** ใช้สำหรับหลอด Progress Bar, ช่องค้นหา/อินพุต หรือรางสวิตช์ โดยเติมคำว่า `inset` ด้านหน้า `box-shadow`
4. **High-Contrast Accent:** ใช้สีสดเพียง 1 สีหลัก (`#F25939`) เพื่อดึงสายตาไปยังเมนูที่เลือกอยู่ (Active State) และแถบความคืบหน้า
5. **Accessibility & Layering Guardrail:**
   - คุมความเข้มของสีตัวอักษรให้อ่านง่าย (`#222629`, ผ่าน WCAG AA) ห้ามใช้สีตัวอักษรจางเกินไปจนกลืนกับพื้นหลัง
   - หลีกเลี่ยงการซ้อนการ์ดนูนหลายชั้นเกินไปจนลายตา (โดยเฉพาะในตารางข้อมูลยาวๆ)
   - ใช้ฟอนต์ `Sarabun` / `TH Sarabun New` สำหรับข้อความภาษาไทยและรองรับมือถือ/เดสก์ท็อป

## Design Tokens & Base CSS

```css
:root {
  --neo-bg: #e9eded;
  --neo-shadow-dark: #c8cece;
  --neo-shadow-light: #ffffff;
  --neo-accent: #f25939;
  --neo-text: #222629;
  --neo-muted: #5a6368;
}
body {
  background: var(--neo-bg);
  color: var(--neo-text);
}
.neo-card {
  background: var(--neo-bg);
  border-radius: 28px;
  padding: 20px;
  box-shadow:
    8px 8px 18px var(--neo-shadow-dark),
    -8px -8px 18px var(--neo-shadow-light);
}
.neo-btn {
  background: var(--neo-bg);
  border: none;
  border-radius: 9999px;
  box-shadow:
    5px 5px 10px var(--neo-shadow-dark),
    -5px -5px 10px var(--neo-shadow-light);
}
.neo-btn.active {
  background: var(--neo-accent);
  color: #fff;
  box-shadow:
    4px 4px 12px rgba(242, 89, 57, 0.35),
    -4px -4px 10px var(--neo-shadow-light);
}
.neo-inset {
  background: var(--neo-bg);
  border-radius: 9999px;
  height: 16px;
  overflow: hidden;
  box-shadow:
    inset 4px 4px 8px var(--neo-shadow-dark),
    inset -4px -4px 8px var(--neo-shadow-light);
}
.neo-inset-fill {
  height: 100%;
  background: linear-gradient(90deg, #ff7a59, var(--neo-accent));
  border-radius: 9999px;
}
```
