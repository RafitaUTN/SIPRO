package com.hotelsilenciodelcampo.sipro;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class SiproUnitTest {
    @Test
    public void applicationIdIsStable() {
        assertEquals("com.hotelsilenciodelcampo.sipro", BuildConfig.APPLICATION_ID);
    }
}
