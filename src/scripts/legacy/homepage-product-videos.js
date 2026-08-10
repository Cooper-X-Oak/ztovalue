(function () {
  'use strict';

  var videos = Array.prototype.slice.call(document.querySelectorAll('.homepage-product-story-video'));
  if (!videos.length) return;

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var ratios = new Map();

  function constrainedNetwork() {
    if (!connection) return false;
    return Boolean(connection.saveData) || connection.effectiveType === 'slow-2g' || connection.effectiveType === '2g';
  }

  function automaticPlaybackAllowed() {
    return !reducedMotion.matches && !constrainedNetwork() && !document.hidden;
  }

  function ensureLoaded(video, preload) {
    if (video.dataset.loaded === 'true') return;
    var source = video.dataset.src;
    if (!source) return;
    video.preload = preload || 'metadata';
    video.src = source;
    video.dataset.loaded = 'true';
    video.load();
  }

  function setPlaying(video, playing) {
    var item = video.closest('.video-item');
    if (item) item.classList.toggle('playing', playing);
  }

  function pauseVideo(video) {
    if (!video.paused) video.pause();
    setPlaying(video, false);
  }

  function playVideo(video, automatic) {
    ensureLoaded(video, automatic ? 'metadata' : 'auto');
    video.muted = true;
    var attempt = video.play();
    if (attempt && typeof attempt.then === 'function') {
      attempt.then(function () {
        setPlaying(video, true);
      }).catch(function () {
        setPlaying(video, false);
      });
    }
  }

  function chooseVisibleVideo() {
    if (!automaticPlaybackAllowed()) {
      videos.forEach(pauseVideo);
      return;
    }

    var selected = null;
    var selectedRatio = 0.54;
    videos.forEach(function (video) {
      var ratio = ratios.get(video) || 0;
      if (ratio > selectedRatio) {
        selected = video;
        selectedRatio = ratio;
      }
    });

    videos.forEach(function (video) {
      if (video === selected) playVideo(video, true);
      else pauseVideo(video);
    });
  }

  videos.forEach(function (video) {
    video.addEventListener('ended', function () {
      video.currentTime = 0;
    });
    video.addEventListener('error', function () {
      setPlaying(video, false);
    });

  });

  document.addEventListener('click', function (event) {
    var playIcon = event.target.closest && event.target.closest('.homepage-product-story .video-item-controls-play');
    if (!playIcon) return;
    var item = playIcon.closest('.video-item');
    var video = item && item.querySelector('.homepage-product-story-video');
    if (video) ensureLoaded(video, 'auto');
  }, true);

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        ratios.set(entry.target, entry.intersectionRatio);
        if (entry.isIntersecting && entry.intersectionRatio > 0.05 && automaticPlaybackAllowed()) {
          ensureLoaded(entry.target, 'metadata');
        }
      });
      chooseVisibleVideo();
    }, {
      rootMargin: '180px 0px',
      threshold: [0, 0.05, 0.25, 0.55, 0.75, 1]
    });
    videos.forEach(function (video) { observer.observe(video); });
  }

  document.addEventListener('visibilitychange', chooseVisibleVideo);
  if (typeof reducedMotion.addEventListener === 'function') reducedMotion.addEventListener('change', chooseVisibleVideo);
  if (connection && typeof connection.addEventListener === 'function') connection.addEventListener('change', chooseVisibleVideo);
}());
