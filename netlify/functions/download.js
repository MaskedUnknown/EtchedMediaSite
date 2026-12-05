import fs from 'node:fs';
import path from 'node:path';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const DELIVERABLES = {
    arachnid: {
        fileName: 'ArachnidRiders-8f92a.png',
        discordUrl: 'https://discord.gg/M3fY3uXQAM'
    },
    ftl: {
        fileName: 'FTLPromoArt_AlienGirl-s2353d.png',
        fileName: 'FTLPromoArt_RobotGirl-d2353s.png',
        discordUrl: 'https://discord.gg/M3fY3uXQAM'
    }
};

export default async (req) => {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get('session_id');
    const fileKey = url.searchParams.get('file') || 'arachnid';
    const mode = url.searchParams.get('mode');
    const item = DELIVERABLES[fileKey];

    if (!sessionId || !item) {
        return new Response('Missing or invalid parameters.', { status: 400 });
    }

    try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        if (session.payment_status !== 'paid') {
            return new Response('Payment not completed.', { status: 403 });
        }

        // 1. Return Discord link + metadata for your React reward screen
        if (mode === 'verify') {
            return Response.json({
                verified: true,
                discordUrl: item.discordUrl,
                downloadUrl: `/.netlify/functions/download?file=${fileKey}&session_id=${sessionId}`
            });
        }

        // 2. Otherwise stream the PNG download
        const filePath = path.resolve('netlify/functions', item.fileName);
        const fileBuffer = fs.readFileSync(filePath);

        return new Response(fileBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'image/png',
                'Content-Disposition': `attachment; filename="${item.fileName}"`,
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'no-store'
            }
        });
    } catch (err) {
        return new Response('Invalid or expired session.', { status: 400 });
    }
};
