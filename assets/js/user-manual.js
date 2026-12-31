/**
 * ============================================================================
 * LMI Leave System — In-App Thai User Manual (7-Part Standard + A4 Print)
 * Implements [USER-MANUAL-REQUIRED] synced with v1.0.0 (2026-12-25)
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};

  function buildManualSectionsHtml() {
    var ver = LMI.CONFIG.APP_VERSION + ' (' + LMI.CONFIG.APP_UPDATED + ')';
    return (
      '<div class="space-y-4 text-sm leading-relaxed">' +
        '<div class="p-3 rounded-xl pill-sage flex flex-wrap items-center justify-between gap-2">' +
          '<div><strong>คู่มือการใช้งานระบบแจ้งลาหยุดพนักงาน (LMI)</strong> • เวอร์ชัน <span class="font-mono-num">' + ver + '</span></div>' +
          '<button type="button" id="printManualA4Btn" class="lmi-btn-primary !text-xs !px-3 no-print">🖨️ พิมพ์ / บันทึกคู่มือ (A4)</button>' +
        '</div>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">1. ภาพรวมระบบและตารางสิทธิ์ผู้ใช้งาน</h4>' +
          '<p>ระบบแจ้งลาหยุดพนักงานของ บริษัท ล๊อกแมท อินทิเกรชั่น จำกัด (LMI) รองรับการยื่นใบลาเต็มวัน ครึ่งวัน และรายชั่วโมง พร้อมลายเซ็นดิจิทัล โดยใช้สายอนุมัติ <strong>1 ขั้นตอนตามลำดับชั้น</strong>:</p>' +
          '<table class="a4-table mt-2 text-xs">' +
            '<thead><tr><th>บทบาท</th><th>การยื่นและแก้ไขใบลา</th><th>สิทธิ์การอนุมัติ</th><th>ตั้งค่าหลังบ้าน</th></tr></thead>' +
            '<tbody>' +
              '<tr><td><strong>พนักงาน</strong></td><td>ยื่นใบลา / แก้ไขตอนรออนุมัติ / ขอยกเลิก</td><td>ส่งถึง <strong>ผู้จัดการ</strong> อนุมัติ</td><td>-</td></tr>' +
              '<tr><td><strong>ผู้จัดการ</strong></td><td>ยื่นใบลา / ดู Dashboard &amp; ปฏิทิน</td><td>อนุมัติใบลาของ <strong>พนักงาน</strong> (ใบลาตนเองส่งถึง <strong>กรรมการผู้จัดการ</strong>)</td><td>เฉพาะผู้ที่ได้รับสิทธิ์ Admin</td></tr>' +
              '<tr><td><strong>กรรมการผู้จัดการ (MD)</strong></td><td>ดูภาพรวมทั้งบริษัท / ส่งออก A4・Excel・CSV</td><td>อนุมัติใบลา <strong>ผู้จัดการ</strong> และอนุมัติแทนได้ทุกระดับ</td><td>เข้าถึงได้เต็มสิทธิ์</td></tr>' +
            '</tbody>' +
          '</table>' +
        '</section>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">2. การเริ่มต้นใช้งานและเข้าสู่ระบบ</h4>' +
          '<ol class="list-decimal pl-5 space-y-1">' +
            '<li>เปิดระบบและตรวจสอบป้ายสถานะด้านบนให้ขึ้น <strong>🟢 พร้อมทำงาน</strong> (หากยังไม่เชื่อมต่อ ให้คลิก <strong>ตั้งค่าการเชื่อมต่อระบบ (GAS URL)</strong> แล้ววางลิงก์ Web App URL จากฝ่าย IT/Admin)</li>' +
            '<li>กรอก <strong>ชื่อพนักงาน (ไม่ต้องใส่คำนำหน้านาม เช่น สมชาย, มณีรัตน์)</strong> ในช่องชื่อผู้ใช้</li>' +
            '<li>กรอก <strong>รหัสพนักงาน 5 หลัก</strong> (เช่น 10001) ในช่องรหัสผ่าน แล้วคลิกปุ่ม <strong>[เข้าสู่ระบบ]</strong> <em>(แนะนำให้กดเปลี่ยนรหัสผ่านส่วนตัว ≥ 6 ตัวอักษรทันทีหลังเข้าใช้ครั้งแรก)</em></li>' +
          '</ol>' +
          '<p class="text-xs text-[var(--muted)] mt-1">ความหมายป้ายสถานะ: 🟢 ซิงค์ล่าสุด (ข้อมูลตรงกับฐานข้อมูลกลาง) | 🟠 รอซิงค์ (มีข้อมูลค้างในเครื่อง) | 🔴 ซิงค์ไม่สำเร็จ (คลิกเพื่อลองซิงค์ใหม่)</p>' +
        '</section>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">3. คู่มือการใช้งานทีละขั้นตอน</h4>' +
          '<ol class="list-decimal pl-5 space-y-1">' +
            '<li><strong>ตั้งค่าลายเซ็นประจำตัว:</strong> คลิกปุ่ม <strong>[✍️ ลายเซ็นของฉัน]</strong> ที่แถบเมนูซ้าย เซ็นชื่อในกรอบเส้นประ (รองรับปุ่ม <strong>↩️ ย้อนกลับ</strong> ทีละเส้น และปุ่ม <strong>⛶ ขยายเซ็นเต็มจอ</strong> สำหรับมือถือ/แท็บเล็ต) แล้วกด <strong>[บันทึกลายเซ็นประจำตัว]</strong> ระบบจะตัดขอบว่างและจัดกึ่งกลางบนใบลา A4 อัตโนมัติ</li>' +
            '<li><strong>ยื่นคำขอลาหยุด:</strong> ในหน้า <strong>[ยื่นใบลา &amp; ปฏิทิน]</strong> เลือกประเภทการลา → เลือกรูปแบบ (<strong>เต็มวัน / ครึ่งวันเช้า / ครึ่งวันบ่าย / รายชั่วโมง</strong>) → เลือกวันที่ (หากลาป่วย ≥ 3 วันทำการ ระบบจะแจ้งเตือนให้แนบใบรับรองแพทย์) → เซ็นชื่อในกรอบ → กดปุ่ม <strong>[ส่งคำขอลาหยุด]</strong> ระบบจะออกเลขที่เอกสารทันที</li>' +
            '<li><strong>แก้ไขหรือยกเลิกใบลา:</strong> รายการที่ยัง <em>รออนุมัติ</em> กดปุ่ม <strong>[แก้ไข]</strong> หรือ <strong>[ยกเลิก]</strong> ได้ทันที หากอนุมัติแล้วให้กด <strong>[ขอยกเลิก]</strong> เพื่อให้ผู้อนุมัติคืนโควตา</li>' +
            '<li><strong>อนุมัติและส่งออกเอกสาร:</strong> ผู้จัดการ/MD เข้าเมนู <strong>[อนุมัติ &amp; ฝ่ายบุคคล]</strong> → กรองตามแผนก/สถานะ → กด <strong>[พิจารณาอนุมัติ]</strong> เพื่อลงลายเซ็นและอนุมัติ/ไม่อนุมัติ → กด <strong>[พิมพ์ A4]</strong> หรือส่งออก <strong>[Excel (.xlsx)]</strong> และ <strong>[CSV (Thai BOM)]</strong></li>' +
            '<li><strong>ปรับวันทำงานวันเสาร์ (Admin):</strong> เข้าเมนู <strong>[จัดการหลังบ้าน]</strong> → แท็บ <strong>[ตั้งค่าวันทำงาน / วันเสาร์]</strong> สลับระหว่าง <em>ทำงานวันเสาร์ (จันทร์–เสาร์)</em> กับ <em>หยุดวันเสาร์ (จันทร์–ศุกร์)</em> หรือเพิ่มวันเสาร์หยุดพิเศษในปฏิทินวันหยุด</li>' +
          '</ol>' +
        '</section>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">4. การซิงค์ข้อมูลและการทำงานเมื่อเน็ตขัดข้อง</h4>' +
          '<p>หากสัญญาณอินเทอร์เน็ตขัดข้องขณะส่งใบลา ระบบจะสำรองร่างข้อมูลไว้ในเครื่องชั่วคราวและแสดงป้าย <strong>🟠 รอซิงค์</strong> พร้อมหน้าต่างแจ้งเตือน เมื่อสัญญาณกลับมาให้กดปุ่ม <strong>[ซิงค์ข้อมูลเข้าสู่ระบบตอนนี้]</strong> และรอให้ป้ายเปลี่ยนเป็น <strong>🟢 ซิงค์ล่าสุด</strong> ก่อนปิดหน้าต่างหรือออกจากระบบ</p>' +
        '</section>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">5. คำถามที่พบบ่อยและการแก้ปัญหาเบื้องต้น (FAQ)</h4>' +
          '<table class="a4-table mt-1 text-xs">' +
            '<thead><tr><th>อาการที่พบ</th><th>สาเหตุที่เป็นไปได้</th><th>วิธีแก้ไขเบื้องต้น</th></tr></thead>' +
            '<tbody>' +
              '<tr><td>บัญชีถูกล็อก 15 นาที</td><td>กรอกรหัสพนักงานผิดติดต่อกันครบ 5 ครั้ง</td><td>รอครบ 15 นาที หรือแจ้ง Admin กดปุ่ม <strong>[ปลดล็อก]</strong> ในหน้าจัดการพนักงาน</td></tr>' +
              '<tr><td>แจ้งเตือน ERR_TIMEOUT</td><td>เซิร์ฟเวอร์เริ่มทำงานใหม่ (Cold Start) หรือเน็ตช้า</td><td>กดปุ่ม <strong>[ลองซิงค์ใหม่]</strong> หรือรอ 5 วินาทีแล้วลองอีกครั้ง</td></tr>' +
              '<tr><td>อัปโหลดใบรับรองแพทย์ไม่ผ่าน</td><td>ไฟล์ใหญ่เกิน 5 MB หรือไม่ใช่รูปภาพ/PDF</td><td>ถ่ายรูปใบรับรองแพทย์ด้วยกล้องมือถือ (ระบบย่อขนาดให้อัตโนมัติ) หรือใช้ไฟล์ PDF ≤ 5 MB</td></tr>' +
              '<tr><td>เปิดไฟล์ CSV ใน Excel แล้วไม่ตรงคอลัมน์</td><td>ใช้ไฟล์รูปแบบเก่า</td><td>ใช้ปุ่ม <strong>[ส่งออก Excel (.xlsx)]</strong> หรือ <strong>[ส่งออก CSV (Thai BOM)]</strong> ในหน้า HR</td></tr>' +
            '</tbody>' +
          '</table>' +
        '</section>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">6. ความปลอดภัย ข้อมูลส่วนบุคคล (PDPA) และช่องทางติดต่อ</h4>' +
          '<p>กรุณาอย่าเปิดเผยรหัสผ่านแก่ผู้อื่น ระบบจัดเก็บใบรับรองแพทย์และประวัติการลาไว้ใน Google Workspace แบบจำกัดสิทธิ์ (Restricted) และ <strong>ไม่มีนโยบายขอเลขประจำตัวประชาชนหรือเลขที่บัญชีธนาคาร</strong> หากพบปัญหาหรือรหัสข้อผิดพลาด (เช่น ERR_...) กรุณาแจ้งฝ่ายบุคคลหรือผู้ดูแลระบบ LMI</p>' +
        '</section>' +

        '<section>' +
          '<h4 class="font-bold text-base mb-1">7. เวอร์ชันและประวัติการอัปเดต</h4>' +
          '<p><strong>' + ver + ':</strong> อัปเกรดชุด UX/Analytics 3 รายการตาม RD v2.2.11 — (1) <strong>ระบบแจ้งเตือน Toast Alerts ใหม่</strong> รองรับแถบเวลา, ข้อความ Error ค้างจนกว่าจะปิด, ปัดทิ้งบนมือถือ และปุ่ม <strong>[เลิกทำ]</strong> 5 วินาทีเมื่อลบประกาศในกระดิ่ง (2) <strong>บทวิเคราะห์ SWOT อ้างอิงตัวเลขจริง &amp; ตารางแผนปรับปรุง</strong> พร้อมเทียบงวดก่อนหน้า (MoM/QoQ/YoY) และคลิกการ์ด KPI กรองตารางในรายงานผู้บริหาร (3) <strong>ตัวเลขใบลารออนุมัติบนเมนูซ้าย</strong>, ปุ่มกรองด่วนแบบ Pill (<em>รอฉันอนุมัติ / ทั้งหมด</em>) และ Skeleton Shimmer Loading</p>' +
        '</section>' +
      '</div>'
    );
  }

  function openManualModal() {
    var html = buildManualSectionsHtml();
    LMI.openModal('❓ คู่มือการใช้งานระบบแจ้งลาหยุดพนักงาน LMI', html, 'max-w-3xl');
    var printBtn = document.getElementById('printManualA4Btn');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        document.getElementById('a4PrintRoot').innerHTML =
          '<div class="a4-sheet">' +
            '<div style="margin-bottom:10pt;">' + LMI.getLogoSvg(34) + '</div>' +
            html +
          '</div>';
        window.print();
      });
    }
  }

  LMI.Manual = { open: openManualModal };
  global.LMI = LMI;
})(window);
