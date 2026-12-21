package com.devcolab.user.event;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserCreatedEvent {
    private String email;
    private String name;
    private String avatar;
    public UserCreatedEvent(String email){
        this.email = email;
    }


}
