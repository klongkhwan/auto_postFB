import express from 'express';
import path from 'path';
import fs from 'fs';
import { chromium } from 'playwright';

const app = express();
app.use(express.json());
app.use(express.static('ui')); // serve หน้าเว็บ UI ที่โฟลเดอร์ ui/
app.use('/img', express.static('img')); // serve รูปภาพใน img/

// === สำหรับ SSE ===
const clients = [];

app.get('/logs', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  clients.push(res);

  req.on('close', () => {
    const index = clients.indexOf(res);
    if (index !== -1) clients.splice(index, 1);
  });
});

function broadcastLog(message) {
  for (const client of clients) {
    client.write(`data: ${message}\n\n`);
  }
  console.log(message);
}

// === API โพสต์ ===
app.post('/post', async (req, res) => {
  const { postText, groupUrls, useImages } = req.body;

  if (!postText || !groupUrls || !Array.isArray(groupUrls)) {
    return res.status(400).send('ข้อมูลไม่ครบ');
  }

  // อ่านไฟล์รูปถ้าเลือกใช้
  let imageFiles = [];
  if (useImages) {
    const imgFolder = path.resolve('./img/');
    imageFiles = fs.readdirSync(imgFolder).map(f => path.join(imgFolder, f));
  }

  broadcastLog('เริ่มเปิด Playwright...');

  const browser = await chromium.launch({ headless: false });
  let context;

  if (fs.existsSync('./auth.json')) {
    broadcastLog('โหลด session จาก auth.json');
    context = await browser.newContext({ storageState: './auth.json' });
  } else {
    broadcastLog('สร้าง session ใหม่');
    context = await browser.newContext();
  }

  const page = await context.newPage();
  await page.goto('https://www.facebook.com/');
  await page.waitForTimeout(1000);
  broadcastLog('เปิดหน้า Facebook แล้ว');

  if (!fs.existsSync('./auth.json')) {
    broadcastLog('กรุณา login Facebook แล้วกด Resume');
    await page.pause();
    await context.storageState({ path: './auth.json' });
    broadcastLog('บันทึก session ลง auth.json แล้ว');
  }

  for (const groupUrl of groupUrls) {
    broadcastLog(`ไปที่กลุ่ม: ${groupUrl}`);
    await page.goto(groupUrl);
    await page.waitForTimeout(2000);

    broadcastLog('กำลังโพสต์ข้อความ...');
    await page.getByRole('button', { name: 'เขียนอะไรสักหน่อย' }).click();
    await page.waitForTimeout(1000);
    await page.getByRole('textbox').fill(postText);

    // กดปุ่ม "รูปภาพ/วิดีโอ" ก่อนเพื่อให้ input file โผล่
    if (useImages && imageFiles.length > 0) {
      // await page.getByRole('button', { name: 'รูปภาพ/วิดีโอ' }).click();
      // await page.waitForTimeout(1000);

      const fileInput = await page.$('input[type="file"][multiple]');
      if (fileInput) {
        await fileInput.setInputFiles(imageFiles);
        await page.waitForTimeout(3000);
        broadcastLog('แนบรูปสำเร็จ');
      } else {
        broadcastLog('❗ ไม่เจอ input file แบบ multiple');
      }
    }

    await page.getByRole('button', { name: 'โพสต์', exact: true }).click();
    broadcastLog('โพสต์เรียบร้อยในกลุ่มนี้');
    await page.waitForTimeout(3000);
  }

  await browser.close();
  broadcastLog('โพสต์เสร็จแล้วทุกกลุ่ม ✅');
  res.send('โพสต์เสร็จแล้ว');
});

// === สำหรับโหลดชื่อไฟล์รูป ===
app.get('/images', (req, res) => {
  const imgFolder = path.resolve('./img/');
  try {
    const files = fs.readdirSync(imgFolder);
    res.json(files);
  } catch (error) {
    console.error('อ่านโฟลเดอร์ img ผิดพลาด:', error);
    res.status(500).json({ error: 'อ่านโฟลเดอร์ img ผิดพลาด' });
  }
});

app.get('/groups', (req, res) => {
  const groupsFile = path.resolve('./groups.json');
  try {
    if (fs.existsSync(groupsFile)) {
      const data = fs.readFileSync(groupsFile, 'utf-8');
      const groups = JSON.parse(data);
      res.json(groups);
    } else {
      res.json([]);
    }
  } catch (error) {
    console.error('อ่าน groups.json ผิดพลาด:', error);
    res.status(500).json({ error: 'อ่าน groups.json ผิดพลาด' });
  }
});


// === Start Server ===
app.listen(3000, () => {
  console.log('เปิดเว็บที่ http://localhost:3000');
});
