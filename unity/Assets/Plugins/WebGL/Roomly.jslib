mergeInto(LibraryManager.library, {
  RoomlyPost: function (ptr) {
    var json = UTF8ToString(ptr);
    queueMicrotask(function () {
      window.dispatchEvent(new CustomEvent("roomly-message", { detail: json }));
    });
  }
});
