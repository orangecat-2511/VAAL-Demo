// Presentation-only desktop/mobile preview.

export function initDevicePreview() {

    const frame = document.getElementById('phone-frame');
    const phone = document.getElementById('phone');

    const buttons = document.querySelectorAll(
        '#preview-bar button'
    );

    const PHONE_WIDTH = 440;
    const PHONE_HEIGHT = 956;
    const FRAME_BORDER = 12;


    // Scale the entire device without shrinking its layout width.

    function resizePhone() {

        const availableWidth =
            window.innerWidth - 32;

        const availableHeight =
            window.innerHeight - 110;

        const scale = Math.max(
            0.1,
            Math.min(
                1,
                availableWidth /
                    (PHONE_WIDTH + FRAME_BORDER),
                availableHeight /
                    (PHONE_HEIGHT + FRAME_BORDER)
            )
        );

        phone.style.setProperty(
            '--phone-scale',
            scale
        );
    }


    // Hide the scrollbar without disabling scrolling.

    frame.addEventListener('load', () => {

        try {

            const doc = frame.contentDocument;

            if (!doc || !doc.head) return;

            if (doc.getElementById('preview-scrollbar-style')) {
                return;
            }

            const style = doc.createElement('style');

            style.id = 'preview-scrollbar-style';

            style.textContent = `
                html,
                body,
                * {
                    scrollbar-width: none;
                }

                ::-webkit-scrollbar {
                    display: none;
                }
            `;

            doc.head.appendChild(style);

        } catch {
            // Ignore inaccessible iframe documents.
        }
    });


    // Switch between desktop and mobile views.

    const set = mobile => {

        if (mobile) {

            frame.src =
                `${location.pathname}?embed=1${location.hash || '#/home'}`;

            resizePhone();

        } else {

            let h = '';

            try {
                h = frame.contentWindow.location.hash;
            } catch {}

            if (h && h !== location.hash) {
                location.hash = h;
            }

            frame.removeAttribute('src');
        }

        phone.hidden = !mobile;

        document.body.classList.toggle(
            'phone-mode',
            mobile
        );

        buttons.forEach(button => {

            const on =
                (button.dataset.view === 'mobile') === mobile;

            button.classList.toggle('on', on);

            button.setAttribute(
                'aria-pressed',
                on
            );
        });

        try {

            sessionStorage.setItem(
                'vaal.view',
                mobile ? 'mobile' : 'desktop'
            );

        } catch {}
    };


    // Device preview controls.

    buttons.forEach(button => {

        button.addEventListener('click', () => {

            set(button.dataset.view === 'mobile');
        });
    });


    // Keep the device fitted to the available screen.

    window.addEventListener('resize', () => {

        if (!phone.hidden) {
            resizePhone();
        }
    });


    // Restore the previously selected view.

    let view = null;

    try {
        view = sessionStorage.getItem('vaal.view');
    } catch {}

    if (view === 'mobile') {
        set(true);
    }
}