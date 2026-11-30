<script>
  import { onMount } from "svelte";

  let { postSlug = "" } = $props();

  let comments = $state([]);
  let error = $state(null);

  let loading = $state(true);
  let nickname = $state("");
  let body = $state("");
  // Honeypot: hidden field bots fill, humans ignore.
  let website = $state("");
  let submitting = $state(false);
  let serverError = $state(null);
  let sent = $state(false);

  async function load() {
    loading = true;
    error = null;
    try {
      const res = await fetch(`/api/comments?slug=${encodeURIComponent(postSlug)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      comments = data.comments;
    } catch (e) {
      error = "Không tải được bình luận.";
    } finally {
      loading = false;
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (website) {
      sent = true; // pretend success to the bot
      return;
    }
    submitting = true;
    serverError = null;
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: postSlug, nickname, body }),
      });
      if (res.status === 429) {
        serverError = "Bạn đang gửi bình luận quá nhanh. Hãy thử lại sau 1 phút.";
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        serverError = data.error ?? `Lỗi (HTTP ${res.status})`;
        return;
      }
      body = "";
      sent = true;
      await load();
    } catch {
      serverError = "Không gửi được. Kiểm tra mạng rồi thử lại.";
    } finally {
      submitting = false;
    }
  }

  function formatTime(iso) {
    return new Date(iso).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  onMount(load);
</script>

<section class="comments my-8" aria-label="Bình luận">
  <h2 class="comments__title">Bình luận ({comments.length})</h2>

  {#if loading}
    <p class="comments__muted">Đang tải bình luận…</p>
  {:else if error}
    <p class="comments__error">{error}</p>
  {:else if comments.length === 0}
    <p class="comments__muted">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
  {:else}
    <ul class="comments__list">
      {#each comments as c (c.id)}
        <li class="comments__item">
          <header>
            <strong>{c.nickname}</strong>
            <time datetime={c.createdAt}>{formatTime(c.createdAt)}</time>
          </header>
          <p>{c.body}</p>
        </li>
      {/each}
    </ul>
  {/if}

  <form class="comments__form" on:submit={submit}>
    <label class="comments__label">
      Tên của bạn
      <input
        type="text"
        bind:value={nickname}
        maxlength="50"
        required
        autocomplete="name"
        placeholder="Khách viếng thăm"
      />
    </label>
    <label class="comments__label">
      Nội dung
      <textarea bind:value={body} maxlength="2000" required rows="4" placeholder="Viết bình luận của bạn…"></textarea>
    </label>
    <!-- Honeypot -->
    <label class="comments__honeypot" aria-hidden="true">
      Website
      <input type="text" name="website" bind:value={website} tabindex="-1" autocomplete="off" />
    </label>

    {#if serverError}<p class="comments__error" role="alert">{serverError}</p>{/if}
    {#if sent}<p class="comments__success">Cảm ơn bạn! Bình luận đã được gửi.</p>{/if}

    <button type="submit" disabled={submitting}>{submitting ? "Đang gửi…" : "Gửi bình luận"}</button>
  </form>
</section>

<style>
  .comments {
    max-width: 100%;
  }
  .comments__title {
    margin-bottom: 1rem;
  }
  .comments__muted,
  .comments__item time {
    opacity: 0.7;
    font-size: 0.9em;
  }
  .comments__list {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 1rem;
    margin: 1rem 0;
  }
  .comments__item header {
    display: flex;
    gap: 0.75rem;
    align-items: baseline;
    margin-bottom: 0.25rem;
  }
  .comments__form {
    display: grid;
    gap: 0.75rem;
    margin-top: 1.5rem;
  }
  .comments__label {
    display: grid;
    gap: 0.25rem;
    font-size: 0.95em;
  }
  .comments__honeypot {
    position: absolute;
    left: -9999px;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  .comments__error {
    color: #d64545;
    font-size: 0.9em;
  }
  .comments__success {
    color: #2e7d32;
    font-size: 0.9em;
  }
</style>
