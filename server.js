const express    = require('express');
const cors       = require('cors');
const axios      = require('axios');

const app  = express();
const PORT = 3001;

// ── Config ────────────────────────────────────────────────────
const BOT_TOKEN = '8221498880:AAF6Y0BfRde1dnuXPG1wOEgLdZ-KpONwuYQ';
// Channels/chats to verify (username or numeric ID)
const VERIFIABLE_CHATS = {
  'join_tg':   '@shibatap',
  'join_chat': '@shibatap_en',
};

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(express.json());

// ── Health check ──────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ status: 'ok', app: 'SHIBA TAP Backend', version: '1.0' });
});

// ── CHECK MEMBERSHIP ──────────────────────────────────────────
// POST /check-membership
// Body: { taskId, userId }
// Returns: { isMember: true/false, message: '...' }
app.post('/check-membership', async (req, res) => {
  const { taskId, userId } = req.body;

  if (!taskId || !userId) {
    return res.status(400).json({ error: 'taskId and userId required' });
  }

  const chatUsername = VERIFIABLE_CHATS[taskId];
  if (!chatUsername) {
    // Task doesn't require membership check — auto-approve
    return res.json({ isMember: true, message: 'Task approved' });
  }

  try {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/getChatMember`;
    const response = await axios.post(url, {
      chat_id: chatUsername,
      user_id: parseInt(userId),
    });

    const status = response.data?.result?.status;
    // member, administrator, creator = in the chat
    // left, kicked, restricted = not in the chat
    const isMember = ['member','administrator','creator'].includes(status);

    return res.json({
      isMember,
      status,
      message: isMember
        ? 'Membership verified ✅'
        : 'You are not a member yet. Please join first.',
    });

  } catch (err) {
    const tgError = err?.response?.data?.description || '';

    // "user not found" means user never interacted with the bot
    // We can't check - approve anyway to avoid blocking
    if (tgError.includes('user not found') || tgError.includes('PARTICIPANT_ID_INVALID')) {
      return res.json({
        isMember: false,
        message: 'Please start the bot first: @shibatap_bot, then try again.',
      });
    }

    console.error('Telegram API error:', tgError || err.message);
    return res.status(500).json({ error: 'Could not verify membership', details: tgError });
  }
});

// ── START ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ SHIBA TAP backend running on port ${PORT}`);
});
