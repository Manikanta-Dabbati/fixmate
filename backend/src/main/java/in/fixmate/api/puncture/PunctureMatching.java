package in.fixmate.api.puncture;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;

final class PunctureMatching {
    record Tech(int id, String name, double lat, double lon, int maxWheels, boolean tube, double rating) {}

    static double km(Tech t, double lat, double lon) {
        return 111 * Math.hypot(lat-t.lat(), (lon-t.lon()) * Math.cos(Math.toRadians(lat)));
    }

    static Tech nearest(List<Tech> team, Collection<Integer> busy, int wheels, String tyre, double lat, double lon) {
        return team.stream().filter(t -> !busy.contains(t.id()) && t.maxWheels() >= wheels)
            .filter(t -> t.tube() || "TUBELESS".equals(tyre))
            .filter(t -> km(t,lat,lon) <= 15)
            .min(Comparator.comparingDouble((Tech t) -> km(t,lat,lon))
                .thenComparing(Comparator.comparingDouble(Tech::rating).reversed())).orElse(null);
    }
}
