
"use strict";

Studio.wave = (() => {
    const timeline = el('timeline');
    const colors = getComputedStyle(document.documentElement);
    const color = name => colors.getPropertyValue('--' + name).trim();

    let revision = 0;
    let zoomLevel = 1;
    let viewStart = 0;

    const MIN_ZOOM = 1;
    const MAX_ZOOM = 16;
    const ZOOM_FACTOR = 2;

    function duration() {
        return Studio.audio.buffer?.duration || 0;
    }

    function visibleDuration() {
        return duration() / zoomLevel;
    }

    function clampView() {
        viewStart = Math.max(
            0,
            Math.min(duration() - visibleDuration(), viewStart)
        );
        el('played').style.clipPath = 'inset(0 100% 0 0)';
el('cursor').style.left = '0%';
    }

    function clear() {
        revision++;
        zoomLevel = 1;
        viewStart = 0;

        timeline.hidden = true;
        el('hover').hidden = true;

        for (const id of ['wave', 'played']) {
            el(id).width = 1;
        }
    }

    function setZoom(value, anchor = 0.5) {
        const data = Studio.audio.buffer;
        if (!data) return;

        anchor = Math.max(0, Math.min(1, anchor));

        const oldDuration = visibleDuration();
        const anchorTime = viewStart + oldDuration * anchor;

        zoomLevel = Math.max(
            MIN_ZOOM,
            Math.min(MAX_ZOOM, value)
        );

        const newDuration = visibleDuration();

        viewStart = anchorTime - newDuration * anchor;

        clampView();
        draw();
        progress(Studio.audio.position() / duration());
    }

    function zoomIn() {
        setZoom(zoomLevel * ZOOM_FACTOR);
    }

    function zoomOut() {
        setZoom(zoomLevel / ZOOM_FACTOR);
    }

    function resetZoom() {
        zoomLevel = 1;
        viewStart = 0;
        draw();
        progress(Studio.audio.position() / duration());
    }

    function pan(seconds) {
        if (!Studio.audio.buffer) return;

        viewStart += seconds;
        clampView();
        draw();
        progress(Studio.audio.position() / duration());
    }

    function timeAt(fraction) {
        return viewStart + fraction * visibleDuration();
    }

    function draw() {
        const data = Studio.audio.buffer;
        if (!data || timeline.hidden) return;

        clampView();

        const token = ++revision;

        const { width, height } = timeline.getBoundingClientRect();

        if (!width || !height) return;

        const ratio = window.devicePixelRatio || 1;
        const columns = Math.max(1, Math.round(width * ratio));

        const layers = ['wave', 'played'].map(id => {
            const canvas = el(id);

            canvas.width = columns;
            canvas.height = Math.round(height * ratio);

            const ctx = canvas.getContext('2d');

            ctx.scale(
                columns / width,
                canvas.height / height
            );

            return ctx;
        });

        const mid = (height + 32) / 2;
        const radius = (height - 44) / 2;

        const divisions = Math.max(
            1,
            Math.floor(width / 106)
        );

        const shownDuration = visibleDuration();

        for (const ctx of layers) {
            ctx.fillStyle = color('bg');
            ctx.fillRect(0, 0, width, height);

            ctx.fillStyle = color('border');
            ctx.fillRect(0, 31, width, 1);
            ctx.fillRect(0, mid, width, 1);

            ctx.font = '11px monospace';

            for (let i = 0; i < divisions; i++) {
                const x = i * width / divisions;

                const time = timeAt(i / divisions);

                ctx.fillStyle = color('border');
                ctx.fillRect(x, 26, 1, height - 26);

                for (let j = 1; j < 5; j++) {
                    ctx.fillRect(
                        x + j * width / divisions / 5,
                        26,
                        1,
                        5
                    );
                }

                ctx.fillStyle = color('muted');

                ctx.fillText(
                    clock(time),
                    x + 6,
                    18
                );
            }
        }

        layers[0].fillStyle = color('wave');
        layers[1].fillStyle = color('played');

        const channels = Array.from(
            { length: data.numberOfChannels },
            (_, i) => data.getChannelData(i)
        );

        let x = 0;

        function batch() {
            if (token !== revision) return;

            const deadline = performance.now() + 9;

            while (x < columns) {
                const startTime =
                    viewStart + (x / columns) * shownDuration;

                const endTime =
                    viewStart + ((x + 1) / columns) * shownDuration;

                const first = Math.min(
                    data.length - 1,
                    Math.floor(startTime * data.sampleRate)
                );

                const end = Math.min(
                    data.length,
                    Math.max(
                        first + 1,
                        Math.floor(endTime * data.sampleRate)
                    )
                );

                let low = Infinity;
                let high = -Infinity;

                for (const samples of channels) {
                    for (let i = first; i < end; i++) {
                        const value = samples[i];

                        if (value < low) low = value;
                        if (value > high) high = value;
                    }
                }

                const top =
                    mid - Math.min(1, high) * radius;

                const bottom =
                    mid - Math.max(-1, low) * radius;

                for (const ctx of layers) {
                    ctx.fillRect(
                        x * width / columns,
                        top,
                        width / columns,
                        Math.max(1 / ratio, bottom - top)
                    );
                }

                x++;

                if (
                    x % 16 === 0 &&
                    performance.now() > deadline
                ) {
                    break;
                }
            }

            if (x < columns) {
                requestAnimationFrame(batch);
            }
        }

        batch();
    }

    function progress(fraction) {
        if (!Studio.audio.buffer) return;

        const position = Math.max(
            0,
            Math.min(1, fraction)
        ) * duration();

        const visibleEnd = viewStart + visibleDuration();

        if (
            position > visibleEnd ||
            position < viewStart
        ) {
            if (zoomLevel > 1) {
                viewStart = Math.max(
                    0,
                    Math.min(
                        duration() - visibleDuration(),
                        position - visibleDuration() * 0.2
                    )
                );

                draw();
            }
        }

        const percent = Math.max(
            0,
            Math.min(
                100,
                ((position - viewStart) / visibleDuration()) * 100
            )
        );

        el('played').style.clipPath =
            'inset(0 ' + (100 - percent) + '% 0 0)';

        el('cursor').style.left = percent + '%';
    }

    function fraction(event) {
        const rect = timeline.getBoundingClientRect();

        return Math.max(
            0,
            Math.min(
                1,
                (event.clientX - rect.left) / rect.width
            )
        );
    }

    timeline.onclick = event => {
        if (!Studio.audio.buffer) return;

        Studio.audio.seek(timeAt(fraction(event)));
    };

    timeline.onpointermove = event => {
        if (
            event.pointerType === 'touch' ||
            !Studio.audio.buffer
        ) {
            return;
        }

        const f = fraction(event);

        el('hover').hidden = false;
        el('hover').style.left = f * 100 + '%';

        el('tip').style.transform =
            'translateX(-' + f * 100 + '%)';

        el('tip').textContent = clock(timeAt(f));
    };

    timeline.onpointerleave = () => {
        el('hover').hidden = true;
    };

    timeline.onwheel = event => {
        if (!Studio.audio.buffer || zoomLevel <= 1) return;

        if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
            event.preventDefault();

           
function pan(seconds) {
    if (!Studio.audio.buffer) return;

    viewStart += seconds;
    clampView();
    draw();

    // Update the playhead without automatically moving
    // the viewport back to the current playback position.
    const position = Studio.audio.position();

    const percent = Math.max(
        0,
        Math.min(
            100,
            ((position - viewStart) / visibleDuration()) * 100
        )
    );

    el('played').style.clipPath =
        'inset(0 ' + (100 - percent) + '% 0 0)';

    el('cursor').style.left = percent + '%';
}
;
        }
    };

    timeline.onkeydown = event => {
        if (!Studio.audio.buffer) return;

        const current = Studio.audio.position();
        const total = duration();

        const times = {
            ArrowLeft: current - 1,
            ArrowRight: current + 1,
            Home: 0,
            End: total
        };

        if (Object.hasOwn(times, event.key)) {
            event.preventDefault();
            Studio.audio.seek(times[event.key]);
        }
    };

    new ResizeObserver(draw).observe(timeline);

    window.addEventListener('resize', draw);

    return {
        draw,
        clear,
        progress,
        zoomIn,
        zoomOut,
        resetZoom,
        pan,
        setZoom,
        get zoomLevel() {
            return zoomLevel;
        }
    };
})();
