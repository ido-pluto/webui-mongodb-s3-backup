import astroForms from '@astro-utils/forms';
import { defineMiddleware, sequence } from 'astro:middleware';
import { SESSION_SECRET } from './config';
import { updateSchedule } from './server/schedule';

updateSchedule();

const forms = astroForms({
    secret: SESSION_SECRET,
    session: {
        cookieName: 'session',
        cookieOptions: { httpOnly: true, sameSite: 'lax', secure: true, maxAge: 60 * 60 * 24 * 90, path: '/' },
    },
});

const requireLogin = defineMiddleware(({ locals, url, redirect }, next) => {
    if (!locals.session.loggedIn && url.pathname !== '/login') {
        return redirect('/login');
    }

    return next();
});

export const onRequest = sequence(forms, requireLogin);
