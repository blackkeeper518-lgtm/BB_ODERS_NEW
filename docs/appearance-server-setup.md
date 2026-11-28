# BB STORE · การเชื่อมต่อ Appearance กลาง

รูปลักษณ์ส่วนกลางของหน้าเว็บอ่านจาก Supabase โปรเจกต์ใหม่ `https://ukinvhhorxmeeksnwrdh.supabase.co` ผ่าน Server เท่านั้น โดยอ่าน `public.appearance_options` และแถวเดียวใน `public.appearance_settings` ที่ `scope_key = 'bb-store'` ไม่ใช่ `app_themes`, `app_backgrounds` หรือ `app_customization_selections` ของ Private Vault เดิม

## เตรียมฐานข้อมูล

เปิด SQL Editor ของโปรเจกต์ Supabase ใหม่ แล้วรัน [appearance-schema.sql](./appearance-schema.sql) สคริปต์สร้างเฉพาะสองตาราง appearance แบบ additive ไม่แก้ข้อมูล Order/Main, Chat, Tracking/Parcel หรือ Private Vault

## ตั้งค่า Server

กำหนด environment variable บน Server/Render:

- `APPEARANCE_SUPABASE_SERVICE_ROLE_KEY` — service-role key ของโปรเจกต์ `ukinvhhorxmeeksnwrdh`; เก็บเป็น Secret ฝั่ง Server ห้ามใส่ใน client bundle, localStorage หรือไฟล์ source
- `APPEARANCE_SUPABASE_URL` — ไม่จำเป็นเมื่อใช้ URL โปรเจกต์ที่ระบุไว้ใน code; ถ้ากำหนดเองต้องเป็น Supabase HTTPS URL และเป็นโปรเจกต์เดียวกันกับ key ด้านบน

งานนี้ไม่ได้เชื่อมฐานข้อมูลจริง ไม่ได้อ่าน/ตรวจ service-role key และไม่ได้แก้การตั้งค่า Render ให้ผู้ใช้

## การอ่านและการบันทึก

หน้าเว็บเรียก endpoint ของ Server เพื่ออ่าน catalog และค่า global JSONB เดียวกันทุกพื้นที่ desktop ของ BB STORE ส่วนการบันทึกจาก Theme Control Room จำกัดไว้ที่ admin endpoint ของ Server เท่านั้น Server ตรวจและจำกัดค่าตัวเลขกับสี/gradient ที่ใช้ก่อนนำไปแสดงผล catalog มีฉาก Background 9 แบบตามต้นแบบ รวม Dark Base, Accent, Card Material, Frame, State และ Button Lab พร้อมตัวปรับความยาวขีดมุมกรอบ หน้า Mobile Inbox คง behavior เดิมและไม่เข้าร่วม appearance reader ใหม่นี้
