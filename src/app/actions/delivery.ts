"use server"

import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/jwt"


const getCountries = async () => {
    // Validate environment variables
    const appId = process.env.SENDSTACK_APP_ID;
    const appSecret = process.env.SENDSTACK_APP_SECRET;

    if (!appId || !appSecret) {
        throw new Error("Missing required environment variables: SENDSTACK_APP_ID or SENDSTACK_APP_SECRET");
    }

    var myHeaders = new Headers();
    myHeaders.append("x-sendstack-source", "control.sendstack");
    myHeaders.append("app_id", appId);
    myHeaders.append("app_secret", appSecret);

    var raw = "";

    var requestOptions = {
        method: 'GET',
        headers: myHeaders,
        body: raw,
    };

    fetch("http://localhost:3030/api/v1/countries", requestOptions)
        .then(response => response.text())
        .then(result => console.log(result))
        .catch(error => console.log('error', error));
}