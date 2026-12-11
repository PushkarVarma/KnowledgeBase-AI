
import crypto from "node:crypto";
import fs from "node:fs";

const getFileChecksum = (filePath) => {

    return new Promise((resolve, reject) => {

        const hash = crypto.createHash("sha256");

        const fileStream = fs.createReadStream(filePath);

        fileStream.on("data", (chunk) => {
            hash.update(chunk);
        });

        fileStream.on("end", () => {
            const checksum = hash.digest("hex");
            resolve(checksum);
        });

        fileStream.on("error", (error) => {
            reject(error);
        });

    });

};


export {
    getFileChecksum
};
