// api/routes/swaps.js
// HTTP layer only: load data, ask lib/swapRules what is allowed, save.
const express = require('express');
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const Swap = require('../models/Swap');
const User = require('../models/User');
const { applyTransition, validateSwapRequest, OPEN_STATUSES } = require('../lib/swapRules');

const router = express.Router();

const populated = (query) => query.populate('requester', 'username').populate('provider', 'username');

/**
 * POST /api/swaps  (private)
 * Body: { providerId, skillRequested, skillOffered }
 */
router.post('/', auth, async (req, res) => {
  const { providerId, skillRequested, skillOffered } = req.body || {};

  const provider = mongoose.isValidObjectId(providerId)
    ? await User.findById(providerId).select('skillsToTeach').lean()
    : null;

  const existingSwaps = provider
    ? await Swap.find({
        requester: req.user.id,
        provider: provider._id,
        status: { $in: OPEN_STATUSES },
      }).lean()
    : [];

  const decision = validateSwapRequest({
    requesterId: req.user.id,
    provider,
    skillRequested,
    skillOffered,
    existingSwaps,
  });
  if (!decision.ok) return res.status(decision.code).json({ msg: decision.msg });

  const swap = await Swap.create(decision.swap);
  return res.status(201).json(await populated(Swap.findById(swap._id)));
});

/**
 * GET /api/swaps/me  (private)
 * Every swap you are part of, newest first.
 */
router.get('/me', auth, async (req, res) => {
  const swaps = await populated(
    Swap.find({ $or: [{ requester: req.user.id }, { provider: req.user.id }] })
  ).sort({ createdAt: -1 });
  return res.json(swaps);
});

// PUT /api/swaps/:id/accept | /reject | /complete  (private)
const ROUTE_ACTIONS = { accept: 'accept', reject: 'decline', complete: 'complete' };

for (const [path, action] of Object.entries(ROUTE_ACTIONS)) {
  router.put(`/:id/${path}`, auth, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ msg: 'Swap not found' });
    }
    const swap = await Swap.findById(req.params.id);
    if (!swap) return res.status(404).json({ msg: 'Swap not found' });

    const decision = applyTransition(swap, action, req.user.id);
    if (!decision.ok) return res.status(decision.code).json({ msg: decision.msg });

    // Conditional update: if two requests race, only the first one moves the status.
    const updated = await populated(
      Swap.findOneAndUpdate(
        { _id: swap._id, status: swap.status },
        { $set: { status: decision.status } },
        { new: true }
      )
    );
    if (!updated) return res.status(409).json({ msg: 'Swap changed meanwhile; reload and try again' });
    return res.json(updated);
  });
}

module.exports = router;
