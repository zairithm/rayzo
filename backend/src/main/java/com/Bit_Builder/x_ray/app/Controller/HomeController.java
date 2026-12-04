package com.Bit_Builder.x_ray.app.Controller;

import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Root URL opens the Swagger UI (report Appendix A.4: /swagger-ui.html). */
@Controller
@Hidden
public class HomeController {
    @GetMapping("/")
    public String home() {
        return "redirect:/swagger-ui.html";
    }
}
