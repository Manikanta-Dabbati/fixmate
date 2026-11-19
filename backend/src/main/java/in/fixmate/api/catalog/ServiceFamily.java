package in.fixmate.api.catalog;

import java.util.List;

public record ServiceFamily(String id, String name, String description, List<ServiceOption> services) {
    public record ServiceOption(String id, String name, String description) {}
}
