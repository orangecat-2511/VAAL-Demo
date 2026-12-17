// VAAL Central Booking System
// Demo module: localStorage persistence, no live OTA/API connection.

import {
  DEMO_PROPERTIES,
  DEMO_UNITS,
  DEMO_BOOKING_GUESTS
} from '../../js/demo-data.js';

// Demo booking seed, shared with the role portals so that every workspace
// starts from the same records when Central Booking has not been opened yet.
export function buildDemoBookings() {
  const today = new Date();

  const dateString = date => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const addDays = (date, days) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  };

  const makeBooking = (
    id, guest, property, unit, start, end,
    source, status, payment, housekeeping,
    revenue, commission
  ) => ({
    id,
    guest,
    email: '',
    phone: '',
    property,
    unit,
    checkin: dateString(addDays(today, start)),
    checkout: dateString(addDays(today, end)),
    source,
    status,
    payment,
    housekeeping,
    guests: 2,
    revenue,
    commission
  });


  const demoBookings = [
    makeBooking(
      'VA-1001', 'Zanele Dlamini', 'P001', 'A-101',
      -2, 2, 'Airbnb', 'Checked-in', 'Paid',
      'In progress', 18500, 1850
    ),
    makeBooking(
      'VA-1002', 'Thabo Mokoena', 'P002', 'B-102',
      1, 5, 'Booking.com', 'Confirmed', 'Paid',
      'Pending', 24000, 2400
    ),
    makeBooking(
      'VA-1003', 'Nia Okafor', 'P001', 'A-204',
      3, 7, 'Direct', 'Confirmed', 'Pending',
      'Pending', 32000, 0
    ),
    makeBooking(
      'VA-1004', 'Kwame Mensah', 'P003', 'C-202',
      5, 9, 'Airbnb', 'Confirmed', 'Partially paid',
      'Pending', 28000, 2800
    ),
    makeBooking(
      'VA-1005', 'Amina Diallo', 'P002', 'B-203',
      -5, -2, 'Booking.com', 'Confirmed', 'Paid',
      'Pending', 16500, 1650
    ),
    makeBooking(
      'VA-1006', 'Tunde Adeyemi', 'P003', 'C-301',
      0, 3, 'Direct', 'Confirmed', 'Paid',
      'Pending', 21000, 0
    )
  ];

  return demoBookings;
}

export function init(container, ctx) {
  const $ = selector => container.querySelector(selector);

  const today = new Date();

  const dateString = date => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const addDays = (date, days) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  };

  const todayString = dateString(today);

  const formatDate = value => {
    if (!value) return '—';

    return new Date(`${value}T00:00:00`).toLocaleDateString(
      'en-IN',
      { day: '2-digit', month: 'short', year: 'numeric' }
    );
  };

  const escapeHTML = value => String(value ?? '').replace(
    /[&<>"']/g,
    char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]
  );

 const properties = DEMO_PROPERTIES.map(property => ({
  id: property.id,
  name: property.name,
  units: DEMO_UNITS
    .filter(unit => unit.propertyId === property.id)
    .map(unit => unit.number)
}));

  const demoBookings = buildDemoBookings();

  const guestById = Object.fromEntries(
  DEMO_BOOKING_GUESTS.map(guest => [guest.id, guest])
);

const bookingsWithGuestDetails = demoBookings.map(booking => {
  const guest = guestById[booking.id];

  return {
    ...booking,
    email: guest?.email || '',
    phone: guest?.phone || ''
  };
});


  const STORAGE_KEY = 'vaal.demo.bookings.v2';

  let bookings = [];

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    bookings = saved ? JSON.parse(saved) : demoBookings;
    if (!Array.isArray(bookings)) bookings = demoBookings;
  } catch {
    bookings = bookingsWithGuestDetails;
  }



  // Update existing demo guest names without touching tenants.
  const demoGuestNames = {
    'VA-1001': 'Zanele Dlamini',
    'VA-1002': 'Thabo Mokoena',
    'VA-1003': 'Nia Okafor',
    'VA-1004': 'Kwame Mensah',
    'VA-1005': 'Amina Diallo',
    'VA-1006': 'Tunde Adeyemi'
  };

  let demoNamesUpdated = false;

  bookings = bookings.map(booking => {
    const newName = demoGuestNames[booking.id];

    if (newName && booking.guest !== newName) {
      demoNamesUpdated = true;
      return { ...booking, guest: newName };
    }

    return booking;
  });

  if (demoNamesUpdated) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  }


  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch {
      toast('Could not save demo data in this browser.');
    }
  };

  let currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let editingId = null;
  let selectedBookingId = null;
  let toastTimer;

  const propertyName = id =>
    properties.find(property => property.id === id)?.name || id;

  const propertyUnits = id =>
    properties.find(property => property.id === id)?.units || [];

  const getBooking = id =>
    bookings.find(booking => booking.id === id);

  const activeBooking = booking =>
    booking.status !== 'Cancelled';

  const isOccupied = booking =>
    activeBooking(booking) &&
    booking.checkin <= todayString &&
    booking.checkout > todayString;

  const overlaps = (startA, endA, startB, endB) =>
    startA < endB && endA > startB;

  function toast(message) {
    const element = $('#bookingToast');
    element.textContent = message;
    element.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      element.classList.remove('show');
    }, 3000);
  }

  function sourceClass(source) {
    if (source === 'Airbnb') return 'event-airbnb';
    if (source === 'Booking.com') return 'event-booking';
    return 'event-direct';
  }

  function sourceLabel(source) {
    return source === 'Booking.com' ? 'Booking.com' : source;
  }

  function statusClass(status) {
    return {
      'Confirmed': 'status-confirmed',
      'Pending': 'status-pending',
      'Checked-in': 'status-checked-in',
      'Cancelled': 'status-cancelled'
    }[status] || 'status-pending';
  }

  function paymentClass(status) {
    return status === 'Paid' ? 'payment-paid' :
      status === 'Refunded' ? 'payment-refunded' :
      'payment-pending';
  }

  function housekeepingClass(status) {
    return status === 'Ready'
      ? 'housekeeping-ready'
      : status === 'In progress'
        ? 'housekeeping-progress'
        : 'housekeeping-progress';
  }

  function getFilters() {
    return {
      property: $('#propertyFilter').value,
      unit: $('#unitFilter').value,
      source: $('#sourceFilter').value,
      status: $('#statusFilter').value
    };
  }

  function filteredBookings() {
    const filters = getFilters();

    return bookings.filter(booking => {
      if (
        filters.property !== 'all' &&
        booking.property !== filters.property
      ) return false;

      if (
        filters.unit !== 'all' &&
        booking.unit !== filters.unit
      ) return false;

      if (
        filters.source !== 'all' &&
        booking.source !== filters.source
      ) return false;

      if (
        filters.status !== 'all' &&
        booking.status !== filters.status
      ) return false;

      return true;
    });
  }

  function fillPropertySelect(select, includeAll = false) {
    select.innerHTML = includeAll
      ? '<option value="all">All properties</option>'
      : '';

    properties.forEach(property => {
      select.insertAdjacentHTML(
        'beforeend',
        `<option value="${property.id}">
          ${escapeHTML(property.name)}
        </option>`
      );
    });
  }

  function fillUnitSelect(select, propertyId, includeAll = false) {
    const units = propertyUnits(propertyId);

    select.innerHTML = includeAll
      ? '<option value="all">All units</option>'
      : '';

    units.forEach(unit => {
      select.insertAdjacentHTML(
        'beforeend',
        `<option value="${escapeHTML(unit)}">
          ${escapeHTML(unit)}
        </option>`
      );
    });
  }

  function updateFilterUnits() {
    const property = $('#propertyFilter').value;
    const unitSelect = $('#unitFilter');
    const previous = unitSelect.value;

    unitSelect.innerHTML = '<option value="all">All units</option>';

    const units = property === 'all'
      ? properties.flatMap(item =>
          item.units.map(unit => ({
            property: item.name,
            unit
          }))
        )
      : propertyUnits(property).map(unit => ({
          property: propertyName(property),
          unit
        }));

    units.forEach(item => {
      const option = document.createElement('option');
      option.value = item.unit;
      option.textContent = `${item.unit} · ${item.property}`;
      unitSelect.append(option);
    });

    if ([...unitSelect.options].some(option => option.value === previous)) {
      unitSelect.value = previous;
    }
  }

  function updateStats() {
    const active = bookings.filter(activeBooking);

    const occupied = active.filter(isOccupied);

    const nextWeek = active.filter(booking =>
      booking.checkin >= todayString &&
      booking.checkin <= dateString(addDays(today, 7))
    );

    const pending = active.filter(booking =>
      booking.payment === 'Pending' ||
      booking.payment === 'Partially paid'
    );

    $('#totalBookings').textContent = active.length;
    $('#occupiedUnits').textContent = occupied.length;
    $('#upcomingCheckins').textContent = nextWeek.length;
    $('#pendingPayments').textContent = pending.length;
  }

  function renderCalendar() {
    const grid = $('#calendarGrid');
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    $('#calendarMonth').textContent =
      currentMonth.toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric'
      });

    grid.innerHTML = '';

    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      .forEach(day => {
        const cell = document.createElement('div');
        cell.className = 'calendar-weekday';
        cell.textContent = day;
        grid.append(cell);
      });

    const firstDay = new Date(year, month, 1);
    const start = new Date(year, month, 1 - firstDay.getDay());

    const visibleBookings = filteredBookings().filter(activeBooking);

    for (let i = 0; i < 42; i++) {
      const day = addDays(start, i);
      const dayKey = dateString(day);

      const cell = document.createElement('div');
      cell.className = 'calendar-day';

      if (day.getMonth() !== month) {
        cell.classList.add('other-month');
      }

      if (dayKey === todayString) {
        cell.classList.add('today');
      }

      const date = document.createElement('div');
      date.className = 'calendar-date';
      date.textContent = day.getDate();
      cell.append(date);

      const events = visibleBookings.filter(booking =>
        booking.checkin <= dayKey &&
        booking.checkout > dayKey
      );

      events.slice(0, 3).forEach(booking => {
        const event = document.createElement('button');
        event.type = 'button';
        event.className =
          `calendar-event ${sourceClass(booking.source)}`;

        event.textContent =
          `${booking.guest} · ${booking.unit}`;

        event.title =
          `${booking.guest} | ${booking.unit} | ${booking.source}`;

        event.dataset.bookingId = booking.id;

        cell.append(event);
      });

      if (events.length > 3) {
        const more = document.createElement('div');
        more.className = 'calendar-more';
        more.textContent = `+${events.length - 3} more`;
        cell.append(more);
      }

      grid.append(cell);
    }
  }

  function renderTable() {
    const body = $('#bookingTableBody');
    const empty = $('#bookingEmpty');

    const list = filteredBookings().sort((a, b) =>
      a.checkin.localeCompare(b.checkin)
    );

    $('#reservationCount').textContent =
      `${list.length} reservation${list.length === 1 ? '' : 's'}`;

    body.innerHTML = '';

    empty.hidden = list.length !== 0;

    list.forEach(booking => {
      const row = document.createElement('tr');

      row.innerHTML = `
        <td>
          <strong>${escapeHTML(booking.guest)}</strong>
          <small>${escapeHTML(booking.id)}</small>
        </td>

        <td>
          <strong>${escapeHTML(propertyName(booking.property))}</strong>
          <small>${escapeHTML(booking.unit)}</small>
        </td>

        <td>
          <span class="booking-source">${escapeHTML(sourceLabel(booking.source))}</span>
        </td>

        <td>
          ${formatDate(booking.checkin)}
          <small>to ${formatDate(booking.checkout)}</small>
        </td>

        <td>
          <span class="payment-status ${paymentClass(booking.payment)}">
            ${escapeHTML(booking.payment)}
          </span>
        </td>

        <td>
          <span class="housekeeping-status ${housekeepingClass(booking.housekeeping)}">
            ${escapeHTML(booking.housekeeping)}
          </span>
        </td>

        <td>
          <span class="booking-status ${statusClass(booking.status)}">
            ${escapeHTML(booking.status)}
          </span>
        </td>

        <td>
          <button class="booking-view-btn"
                  data-action="details"
                  data-booking-id="${escapeHTML(booking.id)}">
            View
          </button>
        </td>
      `;

      body.append(row);
    });
  }

  function render() {
    updateStats();
    renderCalendar();
    renderTable();
  }

  function checkAvailability(property, unit, checkin, checkout, excludeId = null) {
    if (!property || !unit || !checkin || !checkout) {
      return {
        available: false,
        message: 'Select a property, unit and both stay dates.'
      };
    }

    if (checkout <= checkin) {
      return {
        available: false,
        message: 'Check-out must be later than check-in.'
      };
    }

    const conflict = bookings.find(booking =>
      booking.id !== excludeId &&
      activeBooking(booking) &&
      booking.property === property &&
      booking.unit === unit &&
      overlaps(
        checkin,
        checkout,
        booking.checkin,
        booking.checkout
      )
    );

    if (conflict) {
      return {
        available: false,
        message: `Unavailable: ${conflict.unit} already has booking ${conflict.id} from ${formatDate(conflict.checkin)} to ${formatDate(conflict.checkout)}.`
      };
    }

    return {
      available: true,
      message: 'Unit available for the selected dates.'
    };
  }

  function updateAvailabilityMessage() {
    const form = $('#bookingForm');

    const result = checkAvailability(
      form.elements.property.value,
      form.elements.unit.value,
      form.elements.checkin.value,
      form.elements.checkout.value,
      editingId
    );

    const message = $('#availabilityMessage');
    message.textContent = result.message;

    message.classList.toggle('available', result.available);
    message.classList.toggle('unavailable', !result.available);

    return result.available;
  }

  function openBookingModal(booking = null) {
    editingId = booking?.id || null;

    const form = $('#bookingForm');
    form.reset();

    fillPropertySelect($('#formProperty'));
    $('#formProperty').value = booking?.property || properties[0].id;

    fillUnitSelect(
      $('#formUnit'),
      $('#formProperty').value
    );

    $('#formUnit').value = booking?.unit || propertyUnits(
      $('#formProperty').value
    )[0];

    if (booking) {
      form.elements.guest.value = booking.guest;
      form.elements.email.value = booking.email || '';
      form.elements.phone.value = booking.phone || '';
      form.elements.source.value = booking.source;
      form.elements.checkin.value = booking.checkin;
      form.elements.checkout.value = booking.checkout;
      form.elements.guests.value = booking.guests || 2;
      form.elements.revenue.value = booking.revenue || 0;
      form.elements.commission.value = booking.commission || 0;
      form.elements.payment.value = booking.payment;
    } else {
      form.elements.checkin.value = todayString;
      form.elements.checkout.value = dateString(addDays(today, 1));
    }

    $('#bookingModalTitle').textContent =
      booking ? 'Modify booking' : 'Create new booking';

    form.querySelector('[type="submit"]').textContent =
      booking ? 'Save changes' : 'Create booking';

    $('#bookingModal').hidden = false;
    updateAvailabilityMessage();

    form.elements.guest.focus();
  }

  function closeBookingModal() {
    $('#bookingModal').hidden = true;
    editingId = null;
  }

  function showDetails(id) {
    const booking = getBooking(id);
    if (!booking) return;

    selectedBookingId = id;

    $('#detailsTitle').textContent = booking.guest;
    $('#detailsSubtitle').textContent =
      `${booking.id} · ${sourceLabel(booking.source)}`;

    $('#bookingDetailsContent').innerHTML = `
      <div class="booking-detail-grid">
        <div class="booking-detail-item">
          <small>Property</small>
          <strong>${escapeHTML(propertyName(booking.property))}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Unit</small>
          <strong>${escapeHTML(booking.unit)}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Check-in</small>
          <strong>${formatDate(booking.checkin)}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Check-out</small>
          <strong>${formatDate(booking.checkout)}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Guest contact</small>
          <strong>${escapeHTML(booking.email || 'Not provided')}<br>
          ${escapeHTML(booking.phone || '')}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Guests</small>
          <strong>${escapeHTML(booking.guests || 1)}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Booking revenue</small>
          <strong>${Number(booking.revenue || 0).toLocaleString('en-IN')}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Commission</small>
          <strong>${Number(booking.commission || 0).toLocaleString('en-IN')}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Payment status</small>
          <strong>${escapeHTML(booking.payment)}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Housekeeping</small>
          <strong>${escapeHTML(booking.housekeeping)}</strong>
        </div>

        <div class="booking-detail-item">
          <small>Booking status</small>
          <strong>${escapeHTML(booking.status)}</strong>
        </div>
      </div>
    `;

    const actions = $('#detailsActions');
    actions.innerHTML = '';

    if (booking.status !== 'Cancelled') {
      const modify = document.createElement('button');
      modify.className = 'booking-secondary';
      modify.textContent = 'Modify booking';
      modify.dataset.action = 'modify';
      actions.append(modify);

      const housekeeping = document.createElement('button');
      housekeeping.className = 'booking-secondary';
      housekeeping.textContent =
        booking.housekeeping === 'Ready'
          ? 'Mark housekeeping pending'
          : 'Mark housekeeping ready';
      housekeeping.dataset.action = 'housekeeping';
      actions.append(housekeeping);

      if (booking.status === 'Confirmed' ||
          booking.status === 'Pending') {
        const checkin = document.createElement('button');
        checkin.className = 'booking-primary';
        checkin.textContent = 'Mark checked-in';
        checkin.dataset.action = 'checkin';
        actions.append(checkin);
      }

      const cancel = document.createElement('button');
      cancel.className = 'booking-secondary';
      cancel.textContent = 'Cancel booking';
      cancel.dataset.action = 'cancel';
      actions.append(cancel);
    }

    $('#detailsModal').hidden = false;
  }

  function closeDetailsModal() {
    $('#detailsModal').hidden = true;
    selectedBookingId = null;
  }

  function createOrUpdateBooking(event) {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.reportValidity()) return;

    const data = new FormData(form);

    const property = data.get('property');
    const unit = data.get('unit');
    const checkin = data.get('checkin');
    const checkout = data.get('checkout');

    const availability = checkAvailability(
      property,
      unit,
      checkin,
      checkout,
      editingId
    );

    if (!availability.available) {
      updateAvailabilityMessage();
      toast('Booking not saved. Check unit availability.');
      return;
    }

    const revenue = Number(data.get('revenue') || 0);
    const commission = Number(data.get('commission') || 0);

    if (commission > revenue) {
      toast('Commission cannot exceed booking revenue.');
      return;
    }

    const existing = editingId ? getBooking(editingId) : null;

    const booking = {
      id: existing?.id ||
        `VA-${Date.now().toString().slice(-8)}`,

      guest: data.get('guest').trim(),
      email: data.get('email').trim(),
      phone: data.get('phone').trim(),
      source: data.get('source'),
      property,
      unit,
      checkin,
      checkout,
      guests: Number(data.get('guests') || 1),
      revenue,
      commission,
      payment: data.get('payment'),
      housekeeping: existing?.housekeeping || 'Pending',
      status: existing?.status || 'Confirmed'
    };

    if (editingId) {
      bookings = bookings.map(item =>
        item.id === editingId ? booking : item
      );

      toast('Booking updated successfully.');
    } else {
      bookings.push(booking);

      toast('Booking created. Housekeeping has been notified in this demo.');
    }

    save();
    closeBookingModal();
    closeDetailsModal();
    render();
  }

  function handleDetailAction(action) {
    const booking = getBooking(selectedBookingId);
    if (!booking) return;

    if (action === 'modify') {
      closeDetailsModal();
      openBookingModal(booking);
      return;
    }

    if (action === 'cancel') {
      const confirmed = window.confirm(
        `Cancel booking ${booking.id}? The unit will become available for those dates.`
      );

      if (!confirmed) return;

      booking.status = 'Cancelled';
      save();
      closeDetailsModal();
      render();
      toast('Booking cancelled. Demo availability updated.');
      return;
    }

    if (action === 'checkin') {
      booking.status = 'Checked-in';
      booking.housekeeping = 'In progress';
      save();
      closeDetailsModal();
      render();
      toast('Guest checked in. Housekeeping status updated.');
      return;
    }

    if (action === 'housekeeping') {
      booking.housekeeping =
        booking.housekeeping === 'Ready' ? 'Pending' : 'Ready';

      save();
      showDetails(booking.id);
      render();
      toast('Housekeeping status updated.');
    }
  }

  function simulateSync() {
    const now = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });

    $('#airbnbSync').textContent = now;
    $('#bookingSync').textContent = now;

    toast(
      'Demo sync complete. No external channel was contacted.'
    );
  }

  // Initial setup
  fillPropertySelect($('#propertyFilter'), true);
  fillPropertySelect($('#formProperty'));
  updateFilterUnits();
  fillUnitSelect($('#formUnit'), properties[0].id);

  // Calendar navigation
  $('#previousMonth').addEventListener('click', () => {
    currentMonth.setMonth(currentMonth.getMonth() - 1);
    renderCalendar();
  });

  $('#nextMonth').addEventListener('click', () => {
    currentMonth.setMonth(currentMonth.getMonth() + 1);
    renderCalendar();
  });

  $('#todayBtn').addEventListener('click', () => {
    currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    renderCalendar();
  });

  // Filters
  ['propertyFilter', 'unitFilter', 'sourceFilter', 'statusFilter']
    .forEach(id => {
      $(`#${id}`).addEventListener('change', () => {
        if (id === 'propertyFilter') updateFilterUnits();
        render();
      });
    });

  // Form actions
  $('#addBookingBtn').addEventListener('click', () =>
    openBookingModal()
  );

  $('#closeBookingModal').addEventListener('click', closeBookingModal);
  $('#cancelBookingBtn').addEventListener('click', closeBookingModal);

  $('#bookingForm').addEventListener('submit', createOrUpdateBooking);

  $('#formProperty').addEventListener('change', () => {
    fillUnitSelect(
      $('#formUnit'),
      $('#formProperty').value
    );
    updateAvailabilityMessage();
  });

  [
    '#formUnit',
    '#bookingForm [name="checkin"]',
    '#bookingForm [name="checkout"]'
  ].forEach(selector => {
    $(selector).addEventListener('change', updateAvailabilityMessage);
  });

  // Details modal
  $('#closeDetailsModal').addEventListener('click', closeDetailsModal);

  $('#bookingDetailsContent').addEventListener('click', () => {});

  $('#detailsActions').addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    handleDetailAction(button.dataset.action);
  });

  $('#bookingTableBody').addEventListener('click', event => {
    const button = event.target.closest('[data-action="details"]');
    if (button) showDetails(button.dataset.bookingId);
  });

  $('#calendarGrid').addEventListener('click', event => {
    const button = event.target.closest('[data-booking-id]');
    if (button) showDetails(button.dataset.bookingId);
  });

  // Demo channel sync
  $('#syncBookingsBtn').addEventListener('click', simulateSync);

  // Close modals on backdrop click
  ['bookingModal', 'detailsModal'].forEach(id => {
    $(`#${id}`).addEventListener('click', event => {
      if (event.target === $(`#${id}`)) {
        $(`#${id}`).hidden = true;
      }
    });
  });

  // Escape key
  const onKeydown = event => {
    if (event.key === 'Escape') {
      closeBookingModal();
      closeDetailsModal();
    }
  };

  document.addEventListener('keydown', onKeydown);

  render();

  // Router cleanup
  return () => {
    document.removeEventListener('keydown', onKeydown);
    clearTimeout(toastTimer);
  };
}