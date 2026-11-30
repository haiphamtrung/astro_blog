---
author: Hai
pubDatetime: 2026-11-30T10:40:00.000Z
modDatetime: 2026-11-30T10:40:00.000Z
title: Bảo mật cho blog cá nhân trên Cloudflare Pages
tags:
  - security
  - cloudflare
description: "Các lớp bảo mật thực tế cho một blog cá nhân chạy trên Cloudflare Pages + D1: rate limiting, honeypot, CORS, và quản lý secret."
---

Một blog cá nhân nghe có vẻ "chỉ là vài trang tĩnh", nhưng khi thêm CMS, form comment, media storage thì diện tấn công tăng lên đáng kể. Bài này tổng hợp các lớp bảo mật tôi áp dụng cho dự án blog này.

## Bức tranh tổng thể

Stack: **Astro (static) + Sveltia CMS (Git-based) + D1 (comments) + R2 (media)**.
Điểm mấu chốt: nội dung tĩnh không có server để tấn công trực tiếp, nên phần mềm yếu nhất trong hệ thống là **các endpoint API** và **quy trình deploy**.

```
Thủ phạm thường gặp        | Lớp phòng thủ
---------------------------+----------------------------------
Spam comment               | Honeypot + rate limit theo IP
Abuse API                  | Validate input, giới hạn body size
Leak secret                | .env không commit, Cloudflare Secrets
Malicious commit           | Code review / CI check trước khi merge
```

## 1. Rate limiting comment API

Endpoint `POST /api/comments` dễ bị spam bot nhất. Phòng thủ 2 lớp:

- **Honeypot field**: một input `website` được giấu bằng CSS. Người thật không điền, bot thường điền. Nếu có giá trị → từ chối im lặng (vẫn trả 200 để bot không biết mình bị bắt).
- **Per-IP throttle**: đếm số request trong cửa sổ 60s bằng bảng `kv_counters` trong D1. Vượt 3 lần/cửa sổ → trả `429 Too Many Requests`.

```ts
// functions/api/comments/index.ts (trích)
const THROTTLE_WINDOW_MS = 60_000;
const MAX_COMMENTS_PER_WINDOW = 3;
```

Lưu ý: IP của reader phía sau Cloudflare là `cf-connecting-ip` (header `X-Forwarded-For` không đáng tin).

## 2. Validate & giới hạn input

- `nickname`: max 50 ký tự
- `body`: max 2000 ký tự
- `slug`: chỉ dùng để tra cứu, không chạy SQL động (luôn dùng prepared statement `.bind()`)

Không bao giờ nối chuỗi user input vào SQL — D1 prepared statement là chuẩn.

## 3. CORS chặt chẽ

API comment chỉ cần cho phép origin của chính blog:

```ts
const allowedOrigin = new URL(request.url).origin;
headers["Access-Control-Allow-Origin"] = allowedOrigin;
```

Không dùng `*` khi API có thể bị gọi từ các trang khác (mặc dù form của ta không dùng credential, nhưng hẹp origin là an toàn hơn).

## 4. Secret management

| Secret | Lưu ở đâu | Không bao giờ |
|--------|-----------|---------------|
| Cloudflare API Token | `.env` (local) / Cloudflare Dashboard (deploy) | Commit vào Git |
| D1 database_id | `wrangler.jsonc` (public info, không phải secret) | — |
| R2 Access Key ID | `public/admin/config.yml` (an toàn commit) | — |
| R2 Secret Access Key | Browser local storage của CMS | Commit, log, header |

`.gitignore` đã chặn `.env`. Quy tắc: **Access Key ID được coi là public** (giống AWS), **Secret Access Key là secret** — luôn phân biệt rõ khi nói chuyện về R2.

## 5. Sveltia CMS & Git

Sveltia hoạt động bằng cách tạo **Pull Request** thay vì commit thẳng vào `main`:

- Mọi thay đổi nội dung đi qua PR → có thể review trước khi merge.
- Branch `main` nên bật **branch protection** + require PR review (nếu blog có nhiều editor).
- CI (`.github/workflows/ci.yml`) chạy `pnpm build` trước khi cho phép merge — chặn post có frontmatter hỏng.

## 6. Headers bảo mật

`_headers` (tĩnh, Cloudflare Pages auto-apply):

```
/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
```

`nosniff` chặn browser đoán MIME type — quan trọng khi serve file upload từ R2.

## 7. Điều KHÔNG cần làm (và vì sao)

- **WAF phức tạp**: blog tĩnh + 1 API comment, traffic thấp. Rate limit + honeypot đủ.
- **Auth cho reader**: comment không cần tài khoản (post-trust model). Thêm auth = thêm attack surface.
- **Encryption at rest cho R2**: Cloudflare đã encrypt R2 bằng default, không cần tự làm thêm.

## Checklist nhanh

- [ ] Honeypot + rate limit trên form comment
- [ ] Prepared statement cho mọi truy vấn D1
- [ ] `.env` trong `.gitignore`, secret trong Cloudflare Dashboard
- [ ] Branch protection + CI build check
- [ ] `_headers` có `nosniff`
- [ ] CORS origin hẹp

## Tham khảo

- [Cloudflare Workers security](https://developers.cloudflare.com/workers/security/)
- [D1 best practices](https://developers.cloudflare.com/d1/how-tos/best-practices/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
