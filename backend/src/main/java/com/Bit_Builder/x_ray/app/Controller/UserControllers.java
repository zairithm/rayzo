package com.Bit_Builder.x_ray.app.Controller;

import com.Bit_Builder.x_ray.app.Dto.UserProfileResponse;
import com.Bit_Builder.x_ray.app.Services.UserServices;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import static com.Bit_Builder.x_ray.app.Controller.Web.email;

@RestController
@RequestMapping("/user")
@Tag(name = "User", description = "Common user APIs")
public class UserControllers {
    @Autowired
    private UserServices userServices;

    @GetMapping("/my-profile")
    @Operation(summary = "Get My Profile", description = "Profile of the logged in user (patient, doctor or admin). Doctors also get their verification status.")
    public UserProfileResponse getMyProfile() {
        return userServices.getMyProfile(email());
    }
}
