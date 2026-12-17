import { SUGGEST_BY_ROLE, ICONS } from '../config.js';
import { getSession } from '../auth.js';
import { scopedAssistantReply } from '../access.js';

// Chat history is kept per user so one role never sees another role's questions.
const baseKey = 'vaal.ai.v2';

const WELCOME = "Hello! I'm VAAL Intelligence. How can I assist you with your workspace today?";

const REPLIES = [
    [
        /manage|platform/,
        'Simulated response: the VAAL Management Suite brings properties, tenants, landlords, bookings and finance together in one workspace. In this demonstration the module screens are placeholders.'
    ],
    [
        /access|module/,
        'Simulated response: use the sidebar (or the menu and bottom navigation on mobile) to open Executive Dashboard, Properties & Units, Central Booking, Tenants, Landlords and Finance.'
    ],
    [
        /assist|help/,
        'Simulated response: in the full platform, VAAL Intelligence is intended to help you find information and summarise activity across modules. This demo uses predefined answers only and cannot act on your behalf.'
    ],
];

export function mountAssistant(root) {

    const session = getSession();
    const KEY = session && session.role !== 'administrator'
        ? `${baseKey}.${session.userId}`
        : baseKey;
    const SUGGEST = SUGGEST_BY_ROLE[session?.role] || SUGGEST_BY_ROLE.administrator;


    root.insertAdjacentHTML('beforeend', `

        <button id="ai-btn"
                type="button"
                aria-expanded="false"
                aria-controls="ai"
                aria-label="Ask VAAL AI"
                title="Ask VAAL AI">

            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.5"
                 stroke-linecap="round"
                 stroke-linejoin="round"
                 aria-hidden="true">

                <path d="M12 3C13 8 16 11 21 12C16 13 13 16 12 21C11 16 8 13 3 12C8 11 11 8 12 3Z"></path>

            </svg>

        </button>

        <section id="ai"
                 hidden
                 role="dialog"
                 aria-label="VAAL Intelligence assistant">

            <header>

                <div class="ttl">

                    <span class="ai-ico">
                        ${ICONS.sparkles}
                    </span>

                    <div>
                        <b>VAAL Intelligence</b>
                        <small>Demo assistant · simulated responses</small>
                    </div>

                </div>

                <button type="button"
                        id="ai-x"
                        aria-label="Close assistant">
                    ${ICONS.close}
                </button>

            </header>

            <div id="ai-log"
                 role="log"
                 aria-live="polite">
            </div>

            <div class="chips"></div>

            <form autocomplete="off">

                <input
                    aria-label="Message VAAL Intelligence"
                    placeholder="Ask a question">

                <button class="btn" type="submit">
                    Send
                </button>

            </form>

        </section>

    `);

    const $ = s => root.querySelector(s);

    const log = $('#ai-log');
    const panel = $('#ai');
    const input = $('#ai input');

    let hist = [];

    try {
        hist = JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
        hist = [];
    }

    const save = () => {
        try {
            localStorage.setItem(KEY, JSON.stringify(hist));
        } catch {}
    };

    const add = (cls, t) => {

        const d = document.createElement('div');

        d.className = 'msg ' + cls;
        d.textContent = t;

        log.append(d);
        log.scrollTop = log.scrollHeight;

        return d;
    };

    const draw = () => {

        log.innerHTML = '';

        add('bot', WELCOME);

        hist.forEach(m => add(m.r, m.t));
    };

    const ask = q => {

        hist.push({
            r: 'me',
            t: q
        });

        save();

        add('me', q);

        const typing = add(
            'bot typing',
            'VAAL Intelligence is typing…'
        );

        setTimeout(() => {

            typing.remove();

            // Scoped roles answer only from records they are allowed to see.
            const scoped = scopedAssistantReply(getSession(), q);

            const hit = REPLIES.find(
                ([re]) => re.test(q.toLowerCase())
            );

            const t = scoped
                ? 'Simulated response: ' + scoped
                : hit
                ? hit[1]
                : 'Simulated response: this demonstration only has predefined answers. Try one of the suggested questions.';

            hist.push({
                r: 'bot',
                t: t
            });

            save();

            add('bot', t);

        }, 700);
    };

    const toggle = open => {

        panel.hidden = !open;

        root.classList.toggle('ai-open', open);

        $('#ai-btn').setAttribute('aria-expanded', open);

        if (open) {

            log.scrollTop = log.scrollHeight;

            input.focus({
                preventScroll: true
            });

        } else {

            $('#ai-btn').focus();

        }
    };

    const chips = $('.chips');

    SUGGEST.forEach(q => {

        const b = document.createElement('button');

        b.type = 'button';
        b.textContent = q;
        b.onclick = () => ask(q);

        chips.append(b);
    });

    $('#ai-btn').onclick = () => toggle(panel.hidden);

    $('#ai-x').onclick = () => toggle(false);

    $('#ai form').onsubmit = e => {

        e.preventDefault();

        const v = input.value.trim();

        if (v) {
            ask(v);
        }

        input.value = '';
    };

    panel.addEventListener('keydown', e => {

        if (e.key === 'Escape') {

            e.stopPropagation();

            toggle(false);
        }
    });

    draw();

    return {
        open: () => toggle(true),
        close: () => toggle(false)
    };
}