// The thumbnails in gallery.html are the only image list; order is the DOM order.
(function () {
    const links = Array.from(document.querySelectorAll('#hyperbolic-rose-windows .rose-thumb'));
    const modal = document.getElementById('roseModal');
    const full = document.getElementById('roseFull');
    if (!modal || !full || links.length === 0)
        return;
    let index = 0;
    // Wrap around so previous/next can cycle through the entire collection.
    function show(n) {
        index = (n + links.length) % links.length;
        const link = links[index];
        full.src = link.href;
        full.alt = link.dataset.caption;
        document.getElementById('roseCaption').textContent = link.dataset.caption;
        document.getElementById('roseCount').textContent = (index + 1) + ' / ' + links.length;
    }
    links.forEach((link, i) => link.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !modal.showModal)
            return;
        e.preventDefault();
        show(i);
        modal.showModal();
    }));
    modal.querySelector('.rose-close').addEventListener('click', () => modal.close());
    modal.querySelector('.rose-prev').addEventListener('click', () => show(index - 1));
    modal.querySelector('.rose-next').addEventListener('click', () => show(index + 1));
    modal.addEventListener('click', e => {
        if (e.target === modal)
            modal.close();
    });
    modal.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            show(index - 1);
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            show(index + 1);
        }
    });
})();
