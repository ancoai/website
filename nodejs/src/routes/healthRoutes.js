/**
 * Health Check Routes
 */
import express from 'express';

const router = express.Router();

router.get('/', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'Mika AI Dialogue Platform',
        version: '200.0.0',
        timestamp: new Date().toISOString()
    });
});

export default router;
