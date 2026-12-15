export function init(el, ctx) {

    const button = el.querySelector('#enter');

    const enter = () => {
        ctx.go('#/dashboard');
    };

    button.addEventListener('click', enter);

    return () => {
        button.removeEventListener('click', enter);
    };
}