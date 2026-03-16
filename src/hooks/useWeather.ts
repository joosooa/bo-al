import { useEffect, useMemo, useState } from "react";

type WeatherStatus =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "rain"
  | "snow"
  | "thunder";

export type WeatherResult =
  | {
      status: "loading";
    }
  | {
      status: "error";
      message: string;
    }
  | {
      status: "success";
      temperatureC: number;
      code: number;
      label: string;
      kind: WeatherStatus;
    };

function mapWeatherCode(code: number): { kind: WeatherStatus; label: string } {
  // Open-Meteo weather code mapping (simplified)
  // https://open-meteo.com/en/docs
  if (code === 0) return { kind: "clear", label: "맑음" };
  if (code === 1 || code === 2) return { kind: "partly_cloudy", label: "구름 조금" };
  if (code === 3) return { kind: "cloudy", label: "흐림" };
  if (code === 45 || code === 48) return { kind: "fog", label: "안개" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { kind: "rain", label: "비" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { kind: "snow", label: "눈" };
  if (code >= 95 && code <= 99) return { kind: "thunder", label: "뇌우" };
  return { kind: "cloudy", label: "날씨" };
}

async function fetchOpenMeteoCurrent(lat: number, lon: number) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("current_weather", "true");
  url.searchParams.set("temperature_unit", "celsius");
  url.searchParams.set("timezone", "auto");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("날씨 정보를 가져오지 못했어요.");
  const data = await res.json();
  // current_weather: { temperature: number; weathercode: number }
  const temp = Number(data?.current_weather?.temperature);
  const code = Number(data?.current_weather?.weathercode);
  if (Number.isNaN(temp) || Number.isNaN(code)) throw new Error("날씨 응답 형식이 올바르지 않아요.");
  return { temperatureC: temp, code };
}

export function useWeather(): WeatherResult {
  const [state, setState] = useState<WeatherResult>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        if (!navigator.geolocation) {
          setState({ status: "error", message: "이 기기에서 위치 기반 날씨를 지원하지 않아요." });
          return;
        }

        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 5 * 60 * 1000,
          });
        });

        const { latitude, longitude } = pos.coords;
        const { temperatureC, code } = await fetchOpenMeteoCurrent(latitude, longitude);
        const mapped = mapWeatherCode(code);

        if (cancelled) return;
        setState({
          status: "success",
          temperatureC,
          code,
          label: mapped.label,
          kind: mapped.kind,
        });
      } catch (e) {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : "날씨를 불러오지 못했어요.";
        setState({ status: "error", message: msg });
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => state, [state]);
}
