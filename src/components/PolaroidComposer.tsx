import type { CheckinTag, MoodType, SubjectName } from '../types';

export interface PolaroidWatermarkOptions {
  file: File;
  girlName: string;
  daysLeft: number;
  subject: SubjectName;
  tag: CheckinTag;
  mood: MoodType;
  note: string;
}

/**
 * 将手机拍摄的照片压缩并自动合成「粉色2027高考拍立得手账」成图（约 120-180KB）
 */
export async function composePolaroidDataUrl(opts: PolaroidWatermarkOptions): Promise<string> {
  const img = await loadImageFromFile(opts.file);

  const canvasW = 760;
  const paddingX = 38;
  const paddingTop = 44;
  const photoW = canvasW - paddingX * 2;
  const photoH = Math.round(photoW * 0.84);
  const footerH = 168;
  const canvasH = paddingTop + photoH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法初始化画布');

  // 1. 奶油白拍立得相纸底
  const bgGrad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(1, '#FFF5F9');
  ctx.fillStyle = bgGrad;
  roundRect(ctx, 0, 0, canvasW, canvasH, 26);
  ctx.fill();

  // 粉嫩描边
  ctx.strokeStyle = '#FFD3E4';
  ctx.lineWidth = 6;
  roundRect(ctx, 3, 3, canvasW - 6, canvasH - 6, 24);
  ctx.stroke();

  // 2. 顶部粉嫩条纹纸胶带装饰
  ctx.save();
  ctx.translate(canvasW / 2, 16);
  ctx.rotate(-0.03);
  ctx.fillStyle = 'rgba(255, 168, 200, 0.78)';
  roundRect(ctx, -78, -12, 156, 24, 6);
  ctx.fill();
  ctx.restore();

  // 3. 居中裁切绘制原图
  ctx.save();
  roundRect(ctx, paddingX, paddingTop, photoW, photoH, 16);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = photoW / photoH;
  let drawW = photoW;
  let drawH = photoH;
  let offsetX = paddingX;
  let offsetY = paddingTop;

  if (imgRatio > boxRatio) {
    drawW = photoH * imgRatio;
    offsetX = paddingX - (drawW - photoW) / 2;
  } else {
    drawH = photoW / imgRatio;
    offsetY = paddingTop - (drawH - photoH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  // 4. 照片右下角粉色 2027 高考倒计时浮标水印
  const badgeText = `🍓 2027高考倒计时 ${opts.daysLeft} 天`;
  ctx.font = 'bold 22px "Nunito", "PingFang SC", "Microsoft YaHei", sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 34;
  const badgeX = paddingX + photoW - badgeW - 14;
  const badgeY = paddingTop + photoH - 52;
  ctx.fillStyle = 'rgba(255, 92, 147, 0.88)';
  roundRect(ctx, badgeX, badgeY, badgeW, 38, 19);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(badgeText, badgeX + 17, badgeY + 26);

  // 5. 底部拍立得手账文字区
  const footerTop = paddingTop + photoH + 34;
  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // 左侧标签胶囊
  const tagLine = `#${opts.subject} · #${opts.tag} · ${opts.mood}`;
  ctx.fillStyle = '#FFE4EE';
  ctx.font = 'bold 21px "Nunito", "PingFang SC", "Microsoft YaHei", sans-serif';
  const tagW = Math.min(photoW - 190, ctx.measureText(tagLine).width + 26);
  roundRect(ctx, paddingX, footerTop - 24, tagW, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#D93E74';
  ctx.fillText(tagLine, paddingX + 13, footerTop);

  // 右侧日期
  ctx.fillStyle = '#A87D8D';
  ctx.font = '600 19px "Nunito", "PingFang SC", sans-serif';
  const dateW = ctx.measureText(dateStr).width;
  ctx.fillText(dateStr, paddingX + photoW - dateW, footerTop - 2);

  // 碎碎念正文
  ctx.fillStyle = '#5A3643';
  ctx.font = 'bold 24px "Nunito", "PingFang SC", "Microsoft YaHei", sans-serif';
  const caption = opts.note.trim() || `${opts.girlName}今天也在闪闪发光地认真学习！`;
  const clipped = caption.length > 26 ? `${caption.slice(0, 25)}…` : caption;
  ctx.fillText(`“${clipped}”`, paddingX, footerTop + 48);

  // 底部甜蜜签名
  ctx.fillStyle = '#FF7CAB';
  ctx.font = 'bold 18px "Nunito", "PingFang SC", sans-serif';
  ctx.fillText(`✦ ${opts.girlName}的草莓星愿屋 · 2027顶峰相见 ✦`, paddingX, footerTop + 92);

  return canvas.toDataURL('image/jpeg', 0.82);
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
