import { x } from './i18n';
import { saveProfile } from './profile';
import { say } from './state';

// Геолокация: спрашиваем только по нажатию. Точку храним в localStorage этого телефона
// и нигде не отправляем: ни в базу, ни в аналитику. Округляем до ~100 м: для расстояния хватает.
export function useMyLocation(onDone?: () => void) {
  if (!('geolocation' in navigator)) { say(x('Телефон не даёт геолокацию: выбери место из списка', 'Телефон геолокация бермейді: тізімнен таңда')); return; }
  say(x('Ищем, где ты…', 'Қай жердесің, іздеп жатырмыз…'));
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const round = (v: number) => Math.round(v * 1000) / 1000;
      saveProfile({ geo: { lat: round(pos.coords.latitude), lon: round(pos.coords.longitude) } });
      say(x('Готово: расстояния считаем от тебя', 'Дайын: қашықтықты сенен есептейміз'));
      onDone?.();
    },
    () => say(x('Не получилось: разреши геолокацию или выбери место из списка', 'Болмады: геолокацияға рұқсат бер не тізімнен таңда')),
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
  );
}

export const forgetLocation = () => { saveProfile({ geo: null }); say(x('Точку удалили: считаем от центра места', 'Нүкте өшірілді: жердің орталығынан есептейміз')); };
