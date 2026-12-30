async function getSmartWateringAdvice(city = 'Inezgane', lang = 'ar') {
  // محاكاة أو ربط مع OpenWeatherMap API (تقدر تزيد OPENWEATHER_API_KEY فـ .env)
  const isRainExpectedTomorrow = true; // مثال: توقع أمطار غداً

  if (lang === 'ar') {
    return {
      city,
      temp: 19,
      forecast: 'أمطار متوقعة صباح الغد',
      aiRecommendation: isRainExpectedTomorrow
        ? 'تم تأجيل السقي من الخميس إلى الأحد لتوفير 200 مل من الماء.'
        : 'الطقس مشمس، استمر في جدول السقي العادي.',
      waterSavedMl: isRainExpectedTomorrow ? 200 : 0,
    };
  }

  return {
    city,
    temp: 19,
    forecast: 'Rain expected tomorrow morning',
    aiRecommendation: isRainExpectedTomorrow
      ? 'Watering postponed from Thursday to Sunday, saving 200ml of water.'
      : 'Sunny weather, keep your regular watering schedule.',
    waterSavedMl: isRainExpectedTomorrow ? 200 : 0,
  };
}

module.exports = { getSmartWateringAdvice };
