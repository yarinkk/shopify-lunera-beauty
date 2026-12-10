
class RecommendationsCarousel extends HTMLElement {
  constructor() {
    super();

    this.observer = null;
    this.resizeObserver = null;
    this.controller = null;
    this.loaded = false;
  }

  connectedCallback() {
    if (this.loaded) {
      this.initCarousel();
      return;
    }

    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            this.observer.disconnect();
            this.loadRecommendations();
          }
        },
        {
          rootMargin: '300px 0px'
        }
      );

      this.observer.observe(this);
    } else {
      this.loadRecommendations();
    }
  }

  async loadRecommendations() {
    if (this.loaded || !this.dataset.url) return;

    this.controller = new AbortController();
    this.setAttribute('aria-busy', 'true');

    try {
      const response = await fetch(this.dataset.url, {
        signal: this.controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const html = await response.text();

      const documentHTML = new DOMParser().parseFromString(
        html,
        'text/html'
      );

      const recommendations = documentHTML.querySelector(
        'recommendations-carousel'
      );

      if (
        !recommendations ||
        !recommendations.querySelector('[data-track]')
      ) {
        this.hidden = true;
        return;
      }

      this.innerHTML = recommendations.innerHTML;
      this.loaded = true;

      this.initCarousel();

      console.log('Product recommendations loaded');

    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error(
          'Failed to load product recommendations:',
          error
        );

        this.hidden = true;
      }
    } finally {
      this.removeAttribute('aria-busy');
    }
  }

  initCarousel() {
    this.track = this.querySelector('[data-track]');
    this.prevButton = this.querySelector('[data-prev]');
    this.nextButton = this.querySelector('[data-next]');

    if (!this.track || !this.prevButton || !this.nextButton) {
      return;
    }

    this.prevButton.onclick = () => {
      this.moveCarousel(-1);
    };

    this.nextButton.onclick = () => {
      this.moveCarousel(1);
    };

    this.track.onscroll = () => {
      this.updateButtons();
    };

    this.resizeObserver?.disconnect();

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        this.updateButtons();
      });

      this.resizeObserver.observe(this.track);
    }

    this.updateButtons();
  }

  moveCarousel(direction) {
    const card = this.track.querySelector(
      '.recommendations-carousel__card'
    );

    if (!card) return;

    const styles = window.getComputedStyle(this.track);
    const gap = parseFloat(styles.columnGap) || 0;
    const distance = card.getBoundingClientRect().width + gap;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    this.track.scrollBy({
      left: distance * direction,
      behavior: reducedMotion ? 'auto' : 'smooth'
    });
  }

  updateButtons() {
    if (!this.track) return;

    const maxScroll =
      this.track.scrollWidth - this.track.clientWidth;

    this.prevButton.disabled = this.track.scrollLeft <= 2;

    this.nextButton.disabled =
      this.track.scrollLeft >= maxScroll - 2;

    const controls = this.querySelector(
      '.recommendations-carousel__controls'
    );

    if (controls) {
      controls.hidden = maxScroll <= 2;
    }
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.controller?.abort();

    if (this.track) {
      this.track.onscroll = null;
    }
  }
}

if (!customElements.get('recommendations-carousel')) {
  customElements.define(
    'recommendations-carousel',
    RecommendationsCarousel
  );
}
