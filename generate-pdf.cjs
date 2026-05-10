const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  const htmlPath = path.resolve(__dirname, 'manual-book.html');
  const outputPath = path.resolve(__dirname, 'Manual_Book_Astral_Merch.pdf');

  if (!fs.existsSync(htmlPath)) {
    console.error('❌ manual-book.html not found!');
    process.exit(1);
  }

  console.log('🚀 Launching browser...');
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
  await page.goto(fileUrl, { waitUntil: 'networkidle0', timeout: 30000 });

  console.log('📄 Generating PDF...');
  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '20mm', bottom: '20mm', left: '18mm', right: '18mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:8px;color:#999;width:100%;text-align:center;margin-top:8px;">Manual Book — Astral Merch</div>',
    footerTemplate: '<div style="font-size:8px;color:#999;width:100%;text-align:center;margin-bottom:8px;">Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></div>',
  });

  await browser.close();
  console.log(`✅ PDF berhasil dibuat: ${outputPath}`);
})();
