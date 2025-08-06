import mongoose, {Schema} from 'mongoose'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'
import { Video } from './video.models.js'

const userSchema = new Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        email:{
            type: String, 
            required: true,
            unique: true,
            lowercase: true, 
            trim: true,
        },
        fullname:{
            type: String,
            required: true,
            trim: true,
            index: true
        },
        avatar:{
            type: String, //cloudinary url
            required: true,
        },
        coverImage:{
            type: String //cloudinary url
        },
        watchHistory: [
            {
                type: Schema.Types.ObjectId,
                ref: "Video"
            }
        ],
        password:{
            type: String,
            required: [true, "password is required !"],
        },
        refreshToken: {
            type: String
        }
    },
    {
        timestamps: true
    }
)

//Hashing the password with pre hook
userSchema.pre("save", async function(next){
    if(!this.isModified("password")) return next()

    try {
        this.password = await bcrypt.hash(this.password, 10)
    
        next()
    } catch (error) {
        console.log("Error hashing password in pre save book", error)
        next(error);
    }
})

//Check if the password is correct
userSchema.methods.isPasswordCorrect = async function (password){
    return await bcrypt.compare(password, this.password)
}

//Access Token Generator
userSchema.methods.generateAccessToken = function(){
    return jwt.sign(
        {
            _id: this._id,
            username: this.username,
            fullname: this.fullname
        },
        process.env.ACCESS_TOKEN_SECRET,
        {expiresIn: process.env.ACCESS_TOKEN_EXPIRY}
    );
}

//Refresh Token Generator
userSchema.methods.generateRefreshToken = function(){
    return jwt.sign({
        _id: this._id
    },
    process.env.REFRESH_TOKEN_SECRET,
    {expiresIn: process.env.REFRESH_TOKEN_EXPIRY})
}

export  const User = mongoose.model("User", userSchema)