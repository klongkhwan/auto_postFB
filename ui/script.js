async function fetchImages() {
  const res = await fetch('/images');
  if (!res.ok) {
    console.error('ไม่สามารถโหลดชื่อรูปภาพได้');
    return [];
  }
  return await res.json();
}

function showPreview(images) {
  const preview = document.getElementById('preview');
  preview.innerHTML = '';
  images.forEach(filename => {
    const img = document.createElement('img');
    img.src = `/img/${filename}`;
    preview.appendChild(img);
  });
}

document.getElementById('useImages').addEventListener('change', async (e) => {
  if (e.target.checked) {
    const images = await fetchImages();
    showPreview(images);
  } else {
    document.getElementById('preview').innerHTML = '';
  }
});

window.addEventListener('load', async () => {
  // โหลดรูปภาพและแสดง preview ถ้าเปิดใช้แนบรูป
  if (document.getElementById('useImages').checked) {
    const images = await fetchImages();
    showPreview(images);
  }
});

document.getElementById('postBtn').addEventListener('click', async () => {
  const postText = document.getElementById('postText').value.trim();
  const groupUrlsText = document.getElementById('groupUrls').value.trim();
  const useImages = document.getElementById('useImages').checked;

  if (!postText) {
    alert('กรุณากรอกข้อความโพสต์');
    return;
  }
  if (!groupUrlsText) {
    alert('กรุณากรอก URL กลุ่มอย่างน้อย 1 กลุ่ม');
    return;
  }

  const groupUrls = groupUrlsText.split('\n').map(s => s.trim()).filter(s => s);

  const log = document.getElementById('log');
  log.textContent = 'เริ่มโพสต์...\n';

  try {
    const res = await fetch('/post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postText, groupUrls, useImages }),
    });

    const text = await res.text();
    log.textContent += text + '\n';
  } catch (err) {
    log.textContent += 'เกิดข้อผิดพลาด: ' + err.message;
  }
});
