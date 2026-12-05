import fs from 'node:fs';
import path from 'node:path';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const DELIVERABLES = {
    arachnid: {
        files: ['ArachnidRiders-8f92a.png'],
        discordUrl: 'https://discord.gg/Fm47R2aSXk'
    },
    ftl: {
        files: [
            'FTLPromoArt_AlienGirl-s2353d.png',
            'FTLPromoArt_RobotGirl-d2353s.png'
        ],
        discordUrl: 'https://discord.gg/Fm47R2aSXk'
    }
};

export default async (req) => {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get('session_id');
    const fileKey = url.searchParams.get('file') || 'arachnid';
    const fileIndex = Number(url.searchParams.get('index') || 0);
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

        // 1. Return Discord link + all download URLs for your React reward screen
        if (mode === 'verify') {
            const downloadUrls = item.files.map(
                (_, idx) => `/.netlify/functions/download?file=${fileKey}&index=${idx}&session_id=${sessionId}`
            );
            return Response.json({
                verified: true,
                discordUrl: item.discordUrl,
                downloadUrl: downloadUrls[0], // Keeps single-file frontend code working
                downloadUrls // Gives your React screen both links
            });
        }

        // 2. Otherwise stream the requested PNG download
        const chosenFile = item.files[fileIndex] || item.files[0];
        const filePath = path.resolve('netlify/download', chosenFile);
        const fileBuffer = fs.readFileSync(filePath);

        return new Response(fileBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'image/png',
                'Content-Disposition': `attachment; filename="${chosenFile}"`,
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'no-store'
            }
        });
    } catch (err) {
        return new Response('Invalid or expired session.', { status: 400 });
    }
};

