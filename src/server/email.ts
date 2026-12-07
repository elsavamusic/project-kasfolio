/**
 * Pengiriman email transaksional (verifikasi akun, reset password).
 *
 * - Development / belum ada RESEND_API_KEY → email TIDAK dikirim, hanya ditulis
 *   di terminal (lengkap dengan link), supaya kamu bisa mencoba tanpa domain.
 * - Production → dikirim lewat Resend (https://resend.com) dari alamat EMAIL_FROM,
 *   misalnya "Kasfolio <noreply@domainmu.com>". Domain wajib diverifikasi
 *   di Resend (DNS SPF + DKIM) supaya email tidak masuk spam.
 */
export type EmailMessage = { to: string; subject: string; text: string; html: string };

type Sent = EmailMessage & { at: Date };
/** Kotak surat palsu untuk test otomatis. */
export const outbox: Sent[] = [];

export async function sendEmail(msg: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (process.env.NODE_ENV === "test" || !apiKey || !from) {
    outbox.push({ ...msg, at: new Date() });
    if (outbox.length > 50) outbox.shift();
    if (process.env.NODE_ENV !== "test") {
      if (process.env.NODE_ENV === "production") {
        console.error("[email] RESEND_API_KEY / EMAIL_FROM belum diisi. Email TIDAK terkirim ke", msg.to);
      }
      console.log(
        `\n──────── EMAIL (development, tidak benar-benar dikirim) ────────\n` +
          `Kepada : ${msg.to}\nJudul  : ${msg.subject}\n\n${msg.text}\n` +
          `────────────────────────────────────────────────────────────────\n`,
      );
    }
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`[email] Gagal mengirim ke ${msg.to}: ${res.status} ${body.slice(0, 300)}`);
    throw new Error("Email gagal dikirim. Coba lagi beberapa saat.");
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(title: string, intro: string, buttonText: string, url: string, outro: string) {
  const u = escapeHtml(url);
  return `<!doctype html><html lang="id"><body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="100%" style="max-width:480px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td style="font-size:20px;font-weight:bold;color:#2563EB">Kasfolio</td></tr>
<tr><td style="padding-top:16px;font-size:18px;font-weight:bold">${escapeHtml(title)}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.5">${intro}</td></tr>
<tr><td style="padding:24px 0"><a href="${u}" style="background:#2563EB;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;display:inline-block">${escapeHtml(buttonText)}</a></td></tr>
<tr><td style="font-size:13px;color:#64748B;line-height:1.5">${outro}<br><br>Kalau tombol tidak bisa diklik, salin link ini:<br><span style="word-break:break-all">${u}</span></td></tr>
</table></td></tr></table></body></html>`;
}

export function verificationEmail(to: string, name: string, url: string): EmailMessage {
  return {
    to,
    subject: "Verifikasi email akun Kasfolio kamu",
    text: `Hai ${name},\n\nKlik link ini untuk mengaktifkan akun Kasfolio kamu (berlaku 1 jam):\n${url}\n\nKalau kamu tidak merasa mendaftar, abaikan email ini.`,
    html: layout(
      "Aktifkan akun kamu",
      `Hai ${escapeHtml(name)}, terima kasih sudah mendaftar. Klik tombol di bawah untuk memverifikasi email kamu.`,
      "Verifikasi email",
      url,
      "Link berlaku 1 jam. Kalau kamu tidak merasa mendaftar, abaikan email ini.",
    ),
  };
}

export function resetPasswordEmail(to: string, name: string, url: string): EmailMessage {
  return {
    to,
    subject: "Reset password Kasfolio",
    text: `Hai ${name},\n\nKlik link ini untuk membuat password baru (berlaku 1 jam):\n${url}\n\nKalau kamu tidak meminta reset password, abaikan email ini. Password kamu tetap aman.`,
    html: layout(
      "Buat password baru",
      `Hai ${escapeHtml(name)}, kami menerima permintaan reset password untuk akun kamu.`,
      "Buat password baru",
      url,
      "Link berlaku 1 jam dan hanya bisa dipakai sekali. Kalau kamu tidak meminta reset, abaikan email ini.",
    ),
  };
}

export function existingAccountEmail(to: string, name: string, loginUrl: string): EmailMessage {
  return {
    to,
    subject: "Ada yang mencoba mendaftar dengan email kamu",
    text: `Hai ${name},\n\nSeseorang mencoba membuat akun Kasfolio baru dengan email ini, padahal kamu sudah punya akun. Kalau itu kamu, silakan masuk: ${loginUrl}\nLupa password? Pakai menu "Lupa password" di halaman masuk.`,
    html: layout(
      "Kamu sudah punya akun",
      `Hai ${escapeHtml(name)}, seseorang mencoba mendaftar dengan email ini. Kalau itu kamu, cukup masuk saja.`,
      "Masuk ke Kasfolio",
      loginUrl,
      "Lupa password? Pakai menu \"Lupa password\" di halaman masuk.",
    ),
  };
}
