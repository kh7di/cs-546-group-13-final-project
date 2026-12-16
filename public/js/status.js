import { validateStatus } from '/helpers.js';

// STATUS FORM (profile page)
// changes the user's status with fetch() so the page doesn't reload
const statusForm = document.getElementById('status-form');

if (statusForm) {
  const statusSelect = document.getElementById('status-select');
  const statusBadge = document.getElementById('status-badge');
  const statusError = document.getElementById('status-error');
  const submitButton = statusForm.querySelector('button[type="submit"]');
  const resetButton = document.getElementById('status-reset');

  const showStatusError = (message) => {
    statusError.textContent = message;
    statusError.hidden = false;
    statusSelect.focus();
  };

  const clearStatusError = () => {
    statusError.textContent = '';
    statusError.hidden = true;
  };

  // swaps the badge's text and color class, and moves the dropdown to match.
  // status was already checked by the server so it's safe in a class name
  const showStatus = (status) => {
    statusBadge.textContent = status;
    statusBadge.className = `status status-${status}`;
    statusSelect.value = status;
  };

  // both buttons get turned off while a request is out, so a double click can't send two
  const setButtonsDisabled = (disabled) => {
    submitButton.disabled = disabled;
    resetButton.disabled = disabled;
  };

  // sends the request and shows the result. used by both update and reset
  const sendStatusRequest = async (url, method, body, fallbackMessage) => {
    setButtonsDisabled(true);
    try {
      const options = { method: method, headers: { 'Content-Type': 'application/json' } };
      if (body !== undefined) {
        options.body = JSON.stringify(body);
      }
      const response = await fetch(url, options);

      // a crashed server might not send json back, so don't let parsing blow up
      let data = {};
      try {
        data = await response.json();
      } catch (e) {
        data = {};
      }

      if (!response.ok) {
        showStatusError(data.error || fallbackMessage);
        return;
      }
      showStatus(data.status);
    } catch (e) {
      // fetch only throws when there was no response at all (server down, no internet)
      showStatusError('Could not reach the server. Please try again.');
    } finally {
      setButtonsDisabled(false);
    }
  };

  statusForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatusError();

    let status = undefined;
    try {
      status = validateStatus(statusSelect.value);
    } catch (e) {
      showStatusError(e);
      return;
    }

    await sendStatusRequest(
      '/api/users/me/status',
      'PATCH',
      { status: status },
      'Could not update your status. Please try again.'
    );
  });

  // nothing to validate here, the server works out the status from the calendar
  resetButton.addEventListener('click', async () => {
    clearStatusError();
    await sendStatusRequest(
      '/api/users/me/status/reset',
      'POST',
      undefined,
      'Could not reset your status. Please try again.'
    );
  });
}
