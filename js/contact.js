/**
 * Page Contact et formulaires (Phase 4) :
 * Initialise les formulaires de contact, d'alertes et de partenariat avec validation
 * en français, champ piège anti-spam et branchement via config.js.
 */

import SITE_CONFIG from '../config.js';
import { loadContent, escapeHtml } from './content-loader.js';
import { initPageLayout } from './layout.js';
import { initValidatedForm } from './components.js';

async function initContactPage() {
  try {
    const content = await loadContent('content.json');

    initPageLayout(content, {
      activeId: 'contact',
      pageTitle: 'Contact',
      transparentHeader: false,
      showBreadcrumb: true,
    });

    const contactData = content?.contact || {};
    const evtContact = content?.evenement?.contact || {};
    const waBtn = document.getElementById('contact-wa-btn');
    if (waBtn) {
      const num = evtContact.whatsapp || SITE_CONFIG.contact.whatsappNumber;
      const msg = encodeURIComponent(contactData.messageWhatsappPrefill || '');
      waBtn.href = `https://wa.me/${encodeURIComponent(num)}?text=${msg}`;
    }

    const subjectSelect = document.getElementById('contact-sujet');
    if (subjectSelect && Array.isArray(contactData.sujets)) {
      subjectSelect.innerHTML = contactData.sujets
        .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
        .join('');
    }

    const levelSelect = document.getElementById('partner-niveau');
    if (levelSelect && Array.isArray(content?.sponsors?.niveaux)) {
      levelSelect.innerHTML = content.sponsors.niveaux
        .map((n) => `<option value="${escapeHtml(n.id)}">${escapeHtml(n.nom)}</option>`)
        .join('');
    }

    const wireForm = (id, endpoint) => {
      const form = document.getElementById(id);
      if (!form) return;
      const trap = form.querySelector('.field--trap input');
      if (trap) trap.name = SITE_CONFIG.forms.honeypotFieldName;
      initValidatedForm(form, { content, endpoint });
    };

    wireForm('contact-main-form', SITE_CONFIG.forms.contactEndpoint);
    wireForm('contact-alert-form', SITE_CONFIG.forms.alertEndpoint);
    wireForm('contact-partner-form', SITE_CONFIG.forms.partnerEndpoint);
  } catch {
    const err = document.getElementById('contact-load-error');
    if (err) err.hidden = false;
  }
}

initContactPage();
