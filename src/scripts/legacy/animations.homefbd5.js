'use strict';

var HERO_TITLE_WIDTH = 1200;
var HERO_TITLE_HEIGHT = 300;
var heroMotionMediaQuery = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };
var heroSequenceCanvasElement = document.querySelector('#image-sequence');
var isHeroStaticSample = heroSequenceCanvasElement && heroSequenceCanvasElement.dataset.staticSample === 'true';

function clampHeroHeight(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function loadHeroFrameMap(url, frameCount) {
  return fetch(url, { cache: 'force-cache' })
    .then((response) => {
      if (!response.ok) throw new Error(`Hero frame map HTTP ${response.status}`);
      return response.json();
    })
    .then((authority) => {
      const frameMap = authority && authority.publicToSource;
      if (authority.schema !== 'hero-frame-map/v1' || !Array.isArray(frameMap) || frameMap.length !== frameCount) {
        throw new Error('Invalid Hero frame-map authority');
      }
      for (let frame = 0; frame < frameMap.length; frame += 1) {
        if (!Number.isInteger(frameMap[frame]) || frameMap[frame] < 0 || frameMap[frame] >= frameCount) {
          throw new Error(`Invalid Hero source frame at F${frame}`);
        }
        if (frame > 0 && frameMap[frame] < frameMap[frame - 1]) {
          throw new Error(`Hero frame map reverses at F${frame}`);
        }
      }
      if (frameMap[0] !== 0 || frameMap[228] !== 228 || frameMap[frameCount - 1] !== frameCount - 1) {
        throw new Error('Hero frame-map endpoints do not match the approved contract');
      }
      return authority;
    });
}

function measureHeroLayout() {
  var heroElements = document.querySelector('.hero-elements');
  var heroTitle = document.querySelector('.hero-title');
  var heroTitleSvgWrapper = document.querySelector('.hero-title-svg-wrapper');
  var heroElementsRect = heroElements ? heroElements.getBoundingClientRect() : { width: 0, height: 0 };
  var heroElementsStyle = heroElements ? window.getComputedStyle(heroElements) : null;
  var heroTitleInnerWidth = 0;

  if (heroTitle) {
    var heroTitleRect = heroTitle.getBoundingClientRect();
    var heroTitleStyle = window.getComputedStyle(heroTitle);
    heroTitleInnerWidth = Math.max(
      0,
      heroTitleRect.width
        - (parseFloat(heroTitleStyle.paddingLeft) || 0)
        - (parseFloat(heroTitleStyle.paddingRight) || 0)
    );
  }

  if (!heroTitleInnerWidth) {
    heroTitleInnerWidth = heroElementsRect.width;
  }

  var syntheticTitleHeight = heroTitleInnerWidth * HERO_TITLE_HEIGHT / HERO_TITLE_WIDTH;
  var measuredTitleHeight = heroTitleSvgWrapper
    ? heroTitleSvgWrapper.getBoundingClientRect().height
    : syntheticTitleHeight;
  var verticalPadding = heroElementsStyle
    ? (parseFloat(heroElementsStyle.paddingTop) || 0) + (parseFloat(heroElementsStyle.paddingBottom) || 0)
    : 0;
  var heroElementsHeight = Math.round(Math.max(0, heroElementsRect.height - verticalPadding));
  var startHeight = Math.round(clampHeroHeight(measuredTitleHeight / 4, 56, heroElementsHeight));

  return {
    heroElementsHeight: heroElementsHeight,
    heroTitleInnerWidth: Math.round(heroTitleInnerWidth),
    syntheticTitleHeight: Math.round(syntheticTitleHeight),
    startHeight: startHeight
  };
}

var initialHeroLayout = measureHeroLayout();
var initialHeroFramesHeight = initialHeroLayout.startHeight;

// console.log('heroFramesStartHeight: ', initialHeroLayout.startHeight);
// console.log('heroElementsHeight: ', initialHeroLayout.heroElementsHeight);


$('.hero-frames')
  .toggleClass('is-static-sample', !!isHeroStaticSample)
  .height(initialHeroFramesHeight);

function initHomeAnimations() {
  document.documentElement.dataset.heroAnimationInit = 'true';
  gsap.registerPlugin(ScrollTrigger);
  const reducedMotion = heroMotionMediaQuery.matches;

  const applyHeroFrameStart = () => {
    const layout = measureHeroLayout();
    gsap.set('.hero-frames', {
      height: layout.startHeight
    });
    return layout;
  };

  applyHeroFrameStart();


  // gsap.fromTo('.section-promo', {
  //   backgroundPositionY: 'calc(var(--fs-16) * 6.25)',
  // }, {
  //   backgroundPositionY: 'calc(var(--fs-16) * 20)',
  //   scrollTrigger: {
  //     trigger: '.section-promo',
  //     scrub: true,
  //     start: 'top bottom',
  //     // markers: true,
  //   }
  // });

  if (document.querySelector('.hero-title-svg-wrapper')) {
    gsap.to('.hero-title-svg-wrapper', {
      bottom: '110%',
      scrollTrigger: {
        trigger: '.hero-wrapper',
        scrub: true,
        start: 'top',
        end: 'bottom top',
        invalidateOnRefresh: true,
        // markers: true,
      }
    });
  }

  if (document.querySelector('.hero-title-svg')) {
    gsap.to('.hero-title-svg', {
      opacity: 0,
      scrollTrigger: {
        trigger: '.hero-wrapper',
        scrub: true,
        start: 'top',
        end: 'bottom top',
        invalidateOnRefresh: true,
        // markers: true,
      }
    });
  }

  gsap.to('.hero-info', {
    opacity: 1,
    y: 0,
    scrollTrigger: {
      trigger: '.hero-wrapper',
      scrub: true,
      start: 'bottom top',
      end: 'bottom',
      duration: 2,
    }
  });


  gsap.fromTo('.hero-frames', {
    height: () => measureHeroLayout().startHeight
  }, {
    height: () => measureHeroLayout().heroElementsHeight,
    scrollTrigger: {
      trigger: '.hero-wrapper',
      scrub: true,
      start: 'top',
      end: 'bottom',
      invalidateOnRefresh: true,
    }
  });



  const goal31HeroSequence = Object.freeze({
    frameCount: 240,
    fps: 20,
    durationSeconds: 12,
    basePath: '/ztovalue/assets/upload/images/zt-hero-fixed-ball-valve-v3/',
    frameMapPath: '/ztovalue/assets/hero/ztovalve-hero-frame-map-v1.json',
  });
  let frameCount = goal31HeroSequence.frameCount;
  // let urls = new Array(frameCount).fill().map((o, i) => `/ztovalue/assets/upload/images/frames1/${(i+1).toString().padStart(4, '0')}.webp`);
  // let urls = new Array(frameCount).fill().map((o, i) => `/ztovalue/assets/upload/images/frames1_avif/${(i+1).toString().padStart(4, '0')}.avif`);

  // let urls = new Array(frameCount).fill().map((o, i) => `/ztovalue/assets/upload/images/frames1_new/${(i+1).toString().padStart(4, '0')}.webp`);
  // let urls = new Array(frameCount).fill().map((o, i) => `/ztovalue/assets/upload/images/frames1_new_kraken/${(i+1).toString().padStart(4, '0')}.webp`);

  // let urls = new Array(frameCount).fill().map((o, i) => `/ztovalue/assets/upload/images/frames1_new_kraken_fullhd/${(i+1).toString().padStart(4, '0')}.png`);
  let urls = new Array(frameCount).fill().map((o, i) => `${goal31HeroSequence.basePath}${(i+1).toString().padStart(4, '0')}.avif`);

  const heroSequenceCanvas = document.querySelector('#image-sequence');
  const heroFramesElement = document.querySelector('.hero-frames');
  const desktopHeroMotion = window.matchMedia('(min-width: 992px)').matches && !reducedMotion;
  if (heroSequenceCanvas && heroSequenceCanvas.dataset.staticSample !== 'true' && desktopHeroMotion) {
    loadHeroFrameMap(goal31HeroSequence.frameMapPath, frameCount)
      .then((authority) => {
        heroSequenceCanvas.dataset.sequenceAuthority = authority.identity;
        imageSequence({
          urls, // Array of image URLs
          frameMap: authority.publicToSource,
          canvas: "#image-sequence", // <canvas> object to draw to
          clear: true, // only necessary if your images contain transparency
          onUpdate: (publicFrame, sourceFrame) => {
            heroFramesElement && heroFramesElement.classList.add('is-sequence-ready');
            heroSequenceCanvas.dataset.sequenceFrame = String(publicFrame);
            heroSequenceCanvas.dataset.sequenceSourceFrame = String(sourceFrame);
          },
          onError: (index) => {
            const failures = Number(heroSequenceCanvas.dataset.sequenceLoadErrors || 0) + 1;
            heroSequenceCanvas.dataset.sequenceLoadErrors = String(failures);
            if (index === 0) heroSequenceCanvas.dataset.sequenceError = 'first-frame-load-failed';
          },
          fps: goal31HeroSequence.fps,
          scrollTrigger: {
            trigger: '.hero-wrapper',
            // snap: 1,
            scrub: true, // important!
            start: 0,   // start at the very top
            end: 'bottom',
            // end: "max", // entire page
            // markers: true,
          }
        });
      })
      .catch((error) => {
        heroSequenceCanvas.dataset.sequenceError = 'frame-map-authority-failed';
        console.error(error);
      });
  } else if (heroSequenceCanvas) {
    heroSequenceCanvas.dataset.sequenceDisabled = reducedMotion ? 'reduced-motion' : 'mobile';
    if (reducedMotion) {
      heroSequenceCanvas.dataset.reducedMotion = 'true';
      heroFramesElement && heroFramesElement.classList.add('is-reduced-motion');
    }
  }


  let frameCount3 = 170;
  // let urls3 = new Array(frameCount3).fill().map((o, i) => `/ztovalue/assets/upload/images/frames3/${(i+1).toString().padStart(4, '0')}.webp`);
  let urls3 = new Array(frameCount3).fill().map((o, i) => `/ztovalue/assets/upload/images/frames3_avif/${(i+1).toString().padStart(4, '0')}.avif`);
  // console.log(urls3);

  if (!reducedMotion) {
    gsap.to('#section-promo-image-sequence', {
      scale: 1.025,
      scrollTrigger: {
        trigger: '.section-promo',
        scrub: true,
        start: 'top top',
        end: 'bottom bottom',
        // markers: true,
      }
    });
  }

  imageSequence({
    urls: urls3, // Array of image URLs
    canvas: "#section-promo-image-sequence", // <canvas> object to draw images to
    clear: true, // only necessary if your images contain transparency
    // onUpdate: (index, image) => console.log("drew image index", index, ", image:", image),
    // fps: 720,
    scrollTrigger: reducedMotion ? undefined : {
      trigger: '.section-promo',
      // snap: 1,
      scrub: true, // important!
      start: 'top top',
      end: 'bottom bottom',
      // end: "max", // entire page
      // markers: true,
    }
  });


  /*
  Helper function that handles scrubbing through a sequence of images, drawing the appropriate one to the provided canvas.
  Config object properties:
  - urls [Array]: an Array of image URLs
  - canvas [Canvas]: the <canvas> object to draw to
  - scrollTrigger [Object]: an optional ScrollTrigger configuration object like {trigger: "#trigger", start: "top top", end: "+=1000", scrub: true, pin: true}
  - clear [Boolean]: if true, it'll clear out the canvas before drawing each frame (useful if your images contain transparency)
  - paused [Boolean]: true if you'd like the returned animation to be paused initially (this isn't necessary if you're passing in a ScrollTrigger that's scrubbed, but it is helpful if you just want a normal playback animation)
  - fps [Number]: optional frames per second - this determines the duration of the returned animation. This doesn't matter if you're using a scrubbed ScrollTrigger. Defaults to 30fps.
  - onUpdate [Function]: optional callback for when the Tween updates (probably not used very often). It'll pass two parameters: 1) the index of the image (zero-based), and 2) the Image that was drawn to the canvas

  Returns a Tween instance
  */
  function imageSequence(config) {
    let shouldReduceSequenceMotion = reducedMotion && !config.allowReducedMotionScroll,
        playhead = {frame: 0},
        canvas = gsap.utils.toArray(config.canvas)[0] || console.warn("canvas not defined"),
        ctx = canvas.getContext("2d"),
        frameMap = config.frameMap,
        curPublicFrame = -1,
        curSourceFrame = -1,
        targetPublicFrame = 0,
        targetSourceFrame = frameMap[0],
        drawRequest = 0,
        onUpdate = config.onUpdate,
        onError = config.onError,
        images,
        loadedFrames,
        drawFrame = function(publicFrame, sourceFrame) {
          config.clear && ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(images[sourceFrame], 0, 0);
          curPublicFrame = publicFrame;
          curSourceFrame = sourceFrame;
          onUpdate && onUpdate.call(this, publicFrame, sourceFrame, images[sourceFrame]);
        },
        updateImage = function() {
          drawRequest = 0;
          targetPublicFrame = Math.max(0, Math.min(images.length - 1, Math.round(playhead.frame)));
          targetSourceFrame = frameMap[targetPublicFrame];

          if (curSourceFrame < 0) {
            if (loadedFrames[0]) {
              drawFrame(0, 0);
              if (targetSourceFrame !== 0 && loadedFrames[targetSourceFrame]) requestDraw();
            }
            return;
          }

          if (targetSourceFrame === curSourceFrame) {
            if (targetPublicFrame !== curPublicFrame) {
              curPublicFrame = targetPublicFrame;
              onUpdate && onUpdate.call(this, targetPublicFrame, targetSourceFrame, images[targetSourceFrame]);
            }
            return;
          }

          if (loadedFrames[targetSourceFrame]) {
            drawFrame(targetPublicFrame, targetSourceFrame);
          }
        },
        requestDraw = function() {
          if (!drawRequest) {
            drawRequest = requestAnimationFrame(updateImage);
          }
    };
    loadedFrames = new Array(config.urls.length).fill(false);
    images = config.urls.map((url, i) => {
      let img = new Image();
      img.decoding = "async";
      img.onload = function() {
        loadedFrames[i] = true;
        if (i === 0 || i === targetSourceFrame) requestDraw();
      };
      img.onerror = function() {
        loadedFrames[i] = false;
        onError && onError.call(this, i, url);
      };
      setTimeout(function () {
        img.src = url;
      }, i === 0 ? 0 : 700);
      return img;
    });
    return gsap.to(playhead, {
      frame: images.length - 1,
      ease: "none",
      onUpdate: requestDraw,
      duration: images.length / (config.fps || 30),
      paused: shouldReduceSequenceMotion || !!config.paused,
      scrollTrigger: shouldReduceSequenceMotion ? undefined : config.scrollTrigger
    });
  }

}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHomeAnimations, { once: true });
} else {
  initHomeAnimations();
}
