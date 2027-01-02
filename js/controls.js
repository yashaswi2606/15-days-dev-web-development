
"use strict";

(() => {
    const audio = Studio.audio;
    let frame;

    const MIN_ZOOM = 1;
    const MAX_ZOOM = 16;

    function tick() {
        const now = audio.position();
        const duration = audio.buffer?.duration || 0;

        el('elapsed').textContent = clock(now);

        el('timeline').setAttribute(
            'aria-valuenow',
            String(now)
        );

        el('timeline').setAttribute(
            'aria-valuetext',
            clock(now)
        );

        Studio.wave.progress(
            duration ? now / duration : 0
        );

        if (audio.state === 'Playing') {
            frame = requestAnimationFrame(tick);
        }
    }

    function action(id, icon, label) {
        el(id).setAttribute('aria-label', label);
        el(id).title = label;

        el(id).querySelector('img').src =
            'assets/icons/' + icon + '.svg';
    }

    function updateZoomControls() {
        const loaded = Boolean(audio.buffer);
        const zoom = Studio.wave.zoomLevel;

        el('zoomLevel').textContent = zoom + 'x';

        el('zoomIn').disabled =
            !loaded || zoom >= MAX_ZOOM;

        el('zoomOut').disabled =
            !loaded || zoom <= MIN_ZOOM;

        el('resetZoom').disabled =
            !loaded || zoom <= MIN_ZOOM;

        el('panLeft').disabled =
            !loaded || zoom <= MIN_ZOOM;

        el('panRight').disabled =
            !loaded || zoom <= MIN_ZOOM;
    }

    Studio.refresh = () => {
        cancelAnimationFrame(frame);

        const active = [
            'Playing',
            'Starting'
        ].includes(audio.state);

        el('state').textContent = audio.state;

        for (const id of [
            'play',
            'restart',
            'stop',
            'mute',
            'volume',
            'remove'
        ]) {
            el(id).disabled = !audio.buffer;
        }

        action(
            'play',
            active ? 'pause' : 'play',
            active ? 'Pause' : 'Play'
        );

        const duration = audio.buffer?.duration || 0;

        el('total').textContent = clock(duration);

        el('timeline').setAttribute(
            'aria-valuemax',
            String(duration)
        );

        updateZoomControls();

        tick();
    };

    // Playback controls

    el('play').onclick = () => {
        if (['Playing', 'Starting'].includes(audio.state)) {
            audio.pause();
        } else {
            audio.play();
        }
    };

    el('restart').onclick = () => audio.play(0);

    el('stop').onclick = audio.stop;

    // Zoom controls

    el('zoomIn').onclick = () => {
        Studio.wave.zoomIn();
        updateZoomControls();
    };

    el('zoomOut').onclick = () => {
        Studio.wave.zoomOut();
        updateZoomControls();
    };

    el('resetZoom').onclick = () => {
        Studio.wave.resetZoom();
        updateZoomControls();
    };

    // Horizontal navigation

    function panAmount() {
        const duration = audio.buffer?.duration || 0;
        const zoom = Studio.wave.zoomLevel;

        return (duration / zoom) * 0.25;
    }

    el('panLeft').onclick = () => {
        Studio.wave.pan(-panAmount());
    };

    el('panRight').onclick = () => {
        Studio.wave.pan(panAmount());
    };

    // Volume controls

    function showVolume() {
        action(
            'mute',
            audio.muted ? 'muted' : 'speaker',
            audio.muted ? 'Unmute' : 'Mute'
        );

        el('level').textContent =
            audio.muted
                ? 'Muted'
                : el('volume').value + '%';
    }

    el('volume').oninput = () => {
        audio.muted = false;
        showVolume();
    };

    el('mute').onclick = () => {
        audio.muted = !audio.muted;
        showVolume();
    };

})();
