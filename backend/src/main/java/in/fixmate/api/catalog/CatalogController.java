package in.fixmate.api.catalog;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {
    private static final List<ServiceFamily> FAMILIES = List.of(
        new ServiceFamily("vehicle-services", "Vehicle Services",
            "Help for the road and ongoing vehicle care.", List.of(
                new ServiceFamily.ServiceOption("roadside-assistance", "Roadside Assistance",
                    "Request help when your vehicle needs attention on the road."),
                new ServiceFamily.ServiceOption("repair-maintenance", "Repair & Maintenance",
                    "Service and repair support for your vehicle."))),
        new ServiceFamily("appliance-repairs", "Household Appliance Repairs",
            "Repair support for selected household appliances.", List.of(
                new ServiceFamily.ServiceOption("ac-repair", "AC Repair",
                    "Repair support for your air conditioner."),
                new ServiceFamily.ServiceOption("tv-repair", "TV Repair",
                    "Repair support for your television."),
                new ServiceFamily.ServiceOption("washing-machine-repair", "Washing Machine Repair",
                    "Repair support for your washing machine.")))
    );

    @GetMapping
    public List<ServiceFamily> getCatalog() {
        return FAMILIES;
    }
}
