/**
 * INKGUY - Main Interactive JavaScript Module
 */
document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const getScrollBehavior = () => (prefersReducedMotionQuery && prefersReducedMotionQuery.matches ? 'auto' : 'smooth');

  // 1. Mobile Menu Drawer Navigation
  const siteHeader = document.querySelector('.site-header');
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileOverlay = document.querySelector('.mobile-overlay');
  const nav = document.querySelector('.nav');
  const body = document.body;
  let lastHeaderHeight = 0;
  let closeMenuOnDesktop = null;

  function syncHeaderHeight() {
    if (!siteHeader) return;
    const height = siteHeader.offsetHeight;
    if (height !== lastHeaderHeight) {
      lastHeaderHeight = height;
      document.documentElement.style.setProperty('--header-height', `${height}px`);
    }
  }

  syncHeaderHeight();

  let resizeRafId = null;
  window.addEventListener('resize', () => {
    if (resizeRafId !== null) return;
    resizeRafId = requestAnimationFrame(() => {
      resizeRafId = null;
      syncHeaderHeight();
      if (closeMenuOnDesktop) closeMenuOnDesktop();
    });
  }, { passive: true });

  if (menuToggle && mobileOverlay && nav) {
    const dropdowns = document.querySelectorAll('.nav .dropdown');
    let savedScrollY = 0;

    function restoreScrollPosition(targetScrollY) {
      const root = document.documentElement;
      const previousBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      try {
        window.scrollTo({ top: targetScrollY, left: 0, behavior: 'instant' });
      } catch (error) {
        window.scrollTo(0, targetScrollY);
      }
      root.style.scrollBehavior = previousBehavior;
    }

    function setMenuState(isOpen, options = {}) {
      const { restoreScroll = true } = options;
      const wasOpen = body.classList.contains('menu-open');

      if (isOpen && !wasOpen) {
        syncHeaderHeight();
        savedScrollY = window.scrollY;
        body.style.top = `-${savedScrollY}px`;
      }

      document.documentElement.classList.toggle('menu-open', isOpen);
      body.classList.toggle('menu-open', isOpen);
      menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      menuToggle.setAttribute('aria-label', isOpen ? '메뉴 닫기' : '메뉴 열기');
      mobileOverlay.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      dropdowns.forEach(dropdown => {
        dropdown.classList.remove('is-open');
        const trigger = dropdown.querySelector(':scope > a');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
      });

      if (!isOpen && wasOpen) {
        body.style.top = '';
        if (restoreScroll) restoreScrollPosition(savedScrollY);
      }
    }

    function toggleMenu() {
      const shouldOpen = !body.classList.contains('menu-open');
      if (shouldOpen) nav.scrollTop = 0;
      setMenuState(shouldOpen);
      if (shouldOpen) {
        requestAnimationFrame(() => {
          const firstLink = nav.querySelector('a[href]');
          if (firstLink) firstLink.focus({ preventScroll: true });
        });
      }
    }

    function closeMenu(restoreFocus = false, options = {}) {
      setMenuState(false, options);
      if (restoreFocus) menuToggle.focus({ preventScroll: true });
    }

    menuToggle.addEventListener('click', toggleMenu);
    mobileOverlay.addEventListener('click', () => closeMenu(true));

    const serviceTriggers = [...dropdowns].map(dropdown => dropdown.querySelector(':scope > a')).filter(Boolean);
    dropdowns.forEach(dropdown => {
      const trigger = dropdown.querySelector(':scope > a');
      dropdown.addEventListener('mouseenter', () => {
        if (window.innerWidth > 980 && trigger) trigger.setAttribute('aria-expanded', 'true');
      });
      dropdown.addEventListener('mouseleave', () => {
        if (window.innerWidth > 980) {
          dropdown.classList.remove('is-open');
          if (trigger) trigger.setAttribute('aria-expanded', 'false');
        }
      });
      dropdown.addEventListener('focusout', event => {
        if (window.innerWidth > 980 && !dropdown.contains(event.relatedTarget)) {
          dropdown.classList.remove('is-open');
          if (trigger) trigger.setAttribute('aria-expanded', 'false');
        }
      });
    });

    // Close menu when clicking destination navigation links (exclude dropdown trigger in mobile drawer)
    document.querySelectorAll('.nav a').forEach(link => {
      link.addEventListener('click', (e) => {
        const dropdownParent = link.closest('.dropdown');
        const isDropdownTrigger = dropdownParent && link === dropdownParent.querySelector(':scope > a');

        if (window.innerWidth <= 980 && isDropdownTrigger) {
          e.preventDefault();
          const isExpanded = dropdownParent.classList.toggle('is-open');
          link.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
          return;
        }

        if (window.innerWidth <= 980) {
          const destination = new URL(link.href, window.location.href);
          const isSamePageAnchor = destination.origin === window.location.origin &&
            destination.pathname === window.location.pathname &&
            destination.search === window.location.search && destination.hash;
          closeMenu(!isSamePageAnchor, { restoreScroll: !isSamePageAnchor });

          if (isSamePageAnchor) {
            const target = document.getElementById(decodeURIComponent(destination.hash.slice(1)));
            if (target) {
              if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
              requestAnimationFrame(() => {
                target.scrollIntoView({ behavior: getScrollBehavior() });
                target.focus({ preventScroll: true });
              });
            }
          }
        }
      });
    });

    // Keep keyboard focus within the open mobile drawer and close it with Escape.
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (body.classList.contains('menu-open')) {
          closeMenu(true);
          return;
        }
        // 데스크톱 드롭다운이 키보드로 열려 있으면 Escape로 닫는다
        dropdowns.forEach(dropdown => {
          if (dropdown.classList.contains('is-open')) {
            dropdown.classList.remove('is-open');
            const trigger = dropdown.querySelector(':scope > a');
            if (trigger) {
              trigger.setAttribute('aria-expanded', 'false');
              trigger.focus({ preventScroll: true });
            }
          }
        });
        return;
      }

      if (e.key === 'Tab' && body.classList.contains('menu-open')) {
        const focusableElements = [
          ...nav.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
          menuToggle
        ].filter(element => element.getClientRects().length > 0 && element.getAttribute('aria-hidden') !== 'true');
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (firstElement && lastElement && e.shiftKey && document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        } else if (firstElement && lastElement && !e.shiftKey && document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    });

    closeMenuOnDesktop = () => {
      if (window.innerWidth > 980 && body.classList.contains('menu-open')) closeMenu();
    };

    // 데스크톱 드롭다운: Enter/Space는 서브메뉴 토글(앵커 이동 방지), ArrowDown은 첫 항목으로 포커스
    serviceTriggers.forEach(trigger => {
      const dropdown = trigger.closest('.dropdown');
      trigger.addEventListener('keydown', event => {
        if (window.innerWidth <= 980 || !dropdown) return;
        if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (event.key === 'ArrowDown') {
            const submenu = document.getElementById(trigger.getAttribute('aria-controls'));
            const firstLink = submenu && submenu.querySelector('a[href]');
            if (firstLink) {
              dropdown.classList.add('is-open');
              trigger.setAttribute('aria-expanded', 'true');
              firstLink.focus({ preventScroll: true });
            }
          } else {
            const isOpen = dropdown.classList.toggle('is-open');
            trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          }
        }
      });
    });

    mobileOverlay.setAttribute('aria-hidden', 'true');
  }

  // 2. Scroll to Top Floating Button
  const scrollTopBtn = document.querySelector('.scroll-to-top');

  if (scrollTopBtn) {
    let isScrollTopVisible = false;

    function updateScrollTopVisibility() {
      const shouldShow = window.scrollY > 300;
      if (shouldShow === isScrollTopVisible) return;
      isScrollTopVisible = shouldShow;
      scrollTopBtn.classList.toggle('is-visible', shouldShow);
    }

    window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
    updateScrollTopVisibility();

    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: getScrollBehavior() });
    });
  }

  // 3. Formspree AJAX Contact Form Handling
  const form = document.querySelector('#contact form');
  if (form) {
    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton ? submitButton.textContent.trim() : '문의하기';
    let isCooldown = false;
    let cooldownTimer = null;

    function resetButton() {
      isCooldown = false;
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText;
        submitButton.removeAttribute('aria-label');
      }
    }

    function startCooldown(seconds) {
      isCooldown = true;
      let remaining = seconds;
      if (!submitButton) return;
      submitButton.disabled = true;
      submitButton.textContent = `재문의 대기 중 (${remaining}초)`;
      submitButton.setAttribute('aria-label', `재문의 대기 중, ${remaining}초`);

      if (cooldownTimer) clearInterval(cooldownTimer);
      cooldownTimer = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          submitButton.textContent = `재문의 대기 중 (${remaining}초)`;
          submitButton.setAttribute('aria-label', `재문의 대기 중, ${remaining}초`);
        } else {
          clearInterval(cooldownTimer);
          cooldownTimer = null;
          resetButton();
        }
      }, 1000);
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (isCooldown) {
        return;
      }

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = '전송 중...';
      }

      // Remove existing status messages
      const existingMessage = form.querySelector('.form-message');
      if (existingMessage) {
        existingMessage.remove();
      }

      const formData = new FormData(form);
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: formData,
          headers: {
            'Accept': 'application/json'
          }
        });

        if (response.ok) {
          form.reset();
          showFormMessage(form, 'success', '문의가 성공적으로 접수되었습니다! 빠른 시일 내에 연락드리겠습니다.');
          startCooldown(10);
        } else {
          const data = await response.json().catch(() => null);
          if (data && data.errors) {
            showFormMessage(form, 'error', '입력 항목 오류: ' + data.errors.map(err => err.message).join(', '));
          } else {
            showFormMessage(form, 'error', '전송 실패: 서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
          }
          resetButton();
        }
      } catch (error) {
        showFormMessage(form, 'error', '네트워크 연결 오류: 인터넷 연결 상태를 확인 후 다시 시도해 주세요.');
        resetButton();
      }
    });
  }

  function showFormMessage(targetForm, type, messageText) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `form-message ${type}`;
    messageDiv.textContent = messageText;
    messageDiv.setAttribute('role', type === 'error' ? 'alert' : 'status');
    messageDiv.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    messageDiv.setAttribute('aria-atomic', 'true');

    const submitButton = targetForm.querySelector('button[type="submit"]');
    if (submitButton) {
      targetForm.insertBefore(messageDiv, submitButton);
    } else {
      targetForm.appendChild(messageDiv);
    }

    messageDiv.scrollIntoView({ behavior: getScrollBehavior(), block: 'nearest' });
  }

  // 4. Auto-select Service in Contact Form based on URL parameter or link context
  const serviceSelect = document.querySelector('#service');
  if (serviceSelect) {
    const serviceMap = {
      'printer': '프린터 임대',
      'copier': '복합기 임대',
      'supplies': '잉크·토너 공급',
      'maintenance': '유지보수 | A/S',
      'remote': '원격지원',
      'support': '원격지원'
    };

    function selectServiceOption(serviceKey) {
      if (!serviceKey) return;
      const targetText = serviceMap[serviceKey.toLowerCase()] || serviceKey;
      for (let i = 0; i < serviceSelect.options.length; i++) {
        const opt = serviceSelect.options[i];
        if (opt.text.includes(targetText) || opt.value.includes(targetText)) {
          serviceSelect.selectedIndex = i;
          serviceSelect.dispatchEvent(new Event('change'));
          // Visual focus and highlight feedback
          serviceSelect.classList.add('service-highlight');
          setTimeout(() => serviceSelect.classList.remove('service-highlight'), 1800);
          break;
        }
      }
    }

    // Check URL query parameters or hash on initial load
    const urlParams = new URLSearchParams(window.location.search);
    let serviceParam = urlParams.get('service');
    if (!serviceParam && window.location.hash.includes('service=')) {
      const hashQuery = window.location.hash.split('?')[1];
      if (hashQuery) {
        const hashParams = new URLSearchParams(hashQuery);
        serviceParam = hashParams.get('service');
      }
    }

    if (serviceParam) {
      selectServiceOption(serviceParam);
    }

    // In-page CTA buttons with service intent
    document.querySelectorAll('a[href*="service="], a[data-service], #support a[href*="#contact"]').forEach(cta => {
      cta.addEventListener('click', () => {
        const dataService = cta.getAttribute('data-service');
        const href = cta.getAttribute('href') || '';
        if (dataService) {
          selectServiceOption(dataService);
        } else if (href.includes('service=')) {
          const match = href.match(/service=([a-zA-Z0-9_\-]+)/);
          if (match && match[1]) {
            selectServiceOption(match[1]);
          }
        } else if (cta.closest('#support')) {
          selectServiceOption('maintenance');
        }
      });
    });
  }

  // 5. Dark Mode Theme Toggle
  const themeToggles = document.querySelectorAll('.theme-toggle');
  const darkModeQuery = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme(theme, save = true) {
    document.documentElement.setAttribute('data-theme', theme);
    if (save) {
      localStorage.setItem('inkguy-theme', theme);
    }
    const isDark = theme === 'dark';
    const label = isDark ? '라이트 모드로 전환' : '다크 모드로 전환';
    themeToggles.forEach(toggle => {
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('title', label);
      toggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    });
  }

  // Initialize theme (saved choice first, otherwise follow OS color scheme)
  const savedTheme = localStorage.getItem('inkguy-theme');
  applyTheme(savedTheme || (darkModeQuery && darkModeQuery.matches ? 'dark' : 'light'), false);

  themeToggles.forEach(toggle => {
    toggle.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      applyTheme(newTheme, true);
    });
  });

  // Follow OS theme changes until the user picks a theme explicitly.
  if (darkModeQuery) {
    const handleOsThemeChange = (event) => {
      if (!localStorage.getItem('inkguy-theme')) {
        applyTheme(event.matches ? 'dark' : 'light', false);
      }
    };
    if (darkModeQuery.addEventListener) darkModeQuery.addEventListener('change', handleOsThemeChange);
    else if (darkModeQuery.addListener) darkModeQuery.addListener(handleOsThemeChange);
  }

  // 6. Copyright Year Auto-Update
  document.querySelectorAll('.js-copyright-year').forEach(el => {
    el.textContent = new Date().getFullYear();
  });
});
