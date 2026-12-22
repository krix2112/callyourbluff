export interface ShareCardData {
  playerName: string;
  rank: string;
  rankTitle: string;
  score: number;
  modifierName: string;
  headline: string;
  dailySeed?: string | null;
  secretEnding?: boolean;
}

/** Generate a crisp downloadable PNG share card using the game's Sweetie-16 palette. */
export function renderShareCardPng(data: ShareCardData): string {
  const width = 960;
  const height = 540;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = data.secretEnding ? '#241a0d' : '#1a1c2c';
  ctx.fillRect(0, 0, width, height);

  // Subtle pixel grid
  ctx.strokeStyle = data.secretEnding ? '#4a3516' : '#29366f';
  ctx.lineWidth = 2;
  for (let x = 0; x < width; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = 0; y < height; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }

  // Outer pixel frame
  const accent = data.secretEnding ? '#ffcd75' : '#94b0c2';
  ctx.fillStyle = '#141824';
  ctx.fillRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Accent stripe
  ctx.fillStyle = data.secretEnding ? '#ffcd75' : '#41a6f6';
  ctx.fillRect(46, 46, width - 92, 18);

  // Header
  ctx.fillStyle = '#ffcd75';
  ctx.font = '24px "Press Start 2P", monospace';
  ctx.fillText('HACKATHON PANIC SIM', 76, 114);

  if (data.dailySeed) {
    ctx.fillStyle = '#73eff7';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(`DAILY ${data.dailySeed}`, 660, 112);
  }

  // Rank badge
  ctx.fillStyle = data.secretEnding ? '#ffcd75' : '#333c57';
  ctx.fillRect(76, 148, 170, 150);
  ctx.strokeStyle = '#a7f070';
  ctx.lineWidth = 6;
  ctx.strokeRect(76, 148, 170, 150);
  ctx.fillStyle = data.secretEnding ? '#1a1c2c' : '#ffcd75';
  ctx.font = data.rank.length > 1 ? '56px "Press Start 2P", monospace' : '84px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(data.rank, 161, 250);
  ctx.textAlign = 'left';

  // Player info
  ctx.fillStyle = '#f4f4f4';
  ctx.font = '28px "Press Start 2P", monospace';
  ctx.fillText(data.playerName.toUpperCase().slice(0, 12), 282, 192);

  ctx.fillStyle = data.secretEnding ? '#ffcd75' : '#a7f070';
  ctx.font = '20px "Press Start 2P", monospace';
  ctx.fillText(data.rankTitle.toUpperCase().slice(0, 22), 282, 236);

  ctx.fillStyle = '#73eff7';
  ctx.font = '22px "Press Start 2P", monospace';
  ctx.fillText(`SCORE: ${data.score}`, 282, 286);

  // Modifier bar
  ctx.fillStyle = '#94b0c2';
  ctx.font = '16px "Press Start 2P", monospace';
  ctx.fillText(`MODIFIER: ${data.modifierName.toUpperCase()}`, 76, 352);

  // AI Headline box
  ctx.fillStyle = '#20263b';
  ctx.fillRect(76, 378, width - 152, 92);
  ctx.strokeStyle = '#566c86';
  ctx.lineWidth = 4;
  ctx.strokeRect(76, 378, width - 152, 92);

  ctx.fillStyle = '#ffcd75';
  ctx.font = '16px "Press Start 2P", monospace';
  const words = data.headline.toUpperCase().split(/\s+/);
  let line = '';
  let y = 418;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (test.length > 36 && line) {
      ctx.fillText(line, 100, y);
      line = w;
      y += 28;
      if (y > 460) break;
    } else {
      line = test;
    }
  }
  if (line && y <= 460) ctx.fillText(line, 100, y);

  // Footer
  ctx.fillStyle = '#566c86';
  ctx.font = '12px "Press Start 2P", monospace';
  ctx.fillText('LARPATHON 2026 | Team TeenTitans', 76, 496);

  return canvas.toDataURL('image/png');
}

export function downloadShareCard(data: ShareCardData): boolean {
  try {
    const url = renderShareCardPng(data);
    if (!url) return false;
    const link = document.createElement('a');
    link.download = `hackathon-panic-${data.playerName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'run'}.png`;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    return true;
  } catch {
    return false;
  }
}
