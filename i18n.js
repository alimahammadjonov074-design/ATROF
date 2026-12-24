(function () {
  const messages = {
    en: {
      home:"Home", explore:"Explore", upload:"Upload", activity:"Activity", profile:"Profile",
      forYou:"For You", following:"Following", trending:"Trending", discover:"Discover",
      like:"Like", comment:"Comment", share:"Share", save:"Save", settings:"Settings",
      signOut:"Sign out", privateAccount:"Private account", comments:"Comments"
    },
    uz: {
      home:"Bosh", explore:"Kashf", upload:"Yuklash", activity:"Faollik", profile:"Profil",
      forYou:"Siz uchun", following:"Kuzatiladigan", trending:"Trend", discover:"Kashf qilish",
      like:"Yoqdi", comment:"Izoh", share:"Ulashish", save:"Saqlash", settings:"Sozlamalar",
      signOut:"Chiqish", privateAccount:"Yopiq hisob", comments:"Izohlar"
    },
    ru: {
      home:"Главная", explore:"Обзор", upload:"Загрузить", activity:"Активность", profile:"Профиль",
      forYou:"Для вас", following:"Подписки", trending:"Тренды", discover:"Найти",
      like:"Нравится", comment:"Комментарий", share:"Поделиться", save:"Сохранить", settings:"Настройки",
      signOut:"Выйти", privateAccount:"Закрытый аккаунт", comments:"Комментарии"
    }
  };

  let locale = localStorage.getItem("atrof_locale") || "en";
  function setLocale(next) {
    if (!messages[next]) return;
    locale = next;
    localStorage.setItem("atrof_locale", next);
  }
  function t(key) {
    return messages[locale]?.[key] || messages.en[key] || key;
  }
  window.I18N = { t, setLocale, getLocale: () => locale, locales: Object.keys(messages) };
})();
