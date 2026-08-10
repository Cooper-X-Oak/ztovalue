(function () {
  var listeners = [];
  var connection = {
    saveData: true,
    effectiveType: '2g',
    downlink: 0.25,
    rtt: 1200,
    addEventListener: function (type, listener) {
      if (type === 'change') listeners.push(listener);
    },
    removeEventListener: function (type, listener) {
      if (type !== 'change') return;
      listeners = listeners.filter(function (candidate) { return candidate !== listener; });
    }
  };
  try {
    Object.defineProperty(Navigator.prototype, 'connection', {
      configurable: true,
      get: function () { return connection; }
    });
  } catch (error) {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: connection
    });
  }
}());
