import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const safeUserSelect = {
  id: users.id,
  name: users.name,
  email: users.email,
  phone: users.phone,
  country: users.country,
  bio: users.bio,
  image: users.image,
  role: users.role,
  permissions: users.permissions,
  receiveLeads: users.receiveLeads,
  status: users.status,
  createdAt: users.createdAt,
};

export async function GET() {
  try {
    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userResult = await db
      .select(safeUserSelect)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const currentUser = userResult[0];
    if (!currentUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(currentUser, { status: 200 });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const country = typeof body.country === "string" ? body.country.trim() : "";
    const bio = typeof body.bio === "string" ? body.bio.slice(0, 500) : "";
    let imageUrl = typeof body.image === "string" ? body.image : "";

    if (!name) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }

    if (imageUrl && imageUrl.startsWith("data:image")) {
      try {
        const uploadResponse = await cloudinary.uploader.upload(imageUrl, {
          folder: "profile_pictures",
        });
        imageUrl = uploadResponse.secure_url;
      } catch (cloudinaryErr) {
        console.error("Cloudinary Upload Error:", cloudinaryErr);
        return NextResponse.json(
          { error: "Cloudinary upload failed. Please check credentials." },
          { status: 403 }
        );
      }
    }

    await db
      .update(users)
      .set({
        name,
        country,
        bio,
        image: imageUrl || null,
      })
      .where(eq(users.id, userId));

    cookieStore.set("userName", name, { httpOnly: false, path: "/" });
    cookieStore.set("userImage", imageUrl || "", { httpOnly: false, path: "/" });

    return NextResponse.json(
      { success: true, message: "Profile updated successfully!", imageUrl },
      { status: 200 }
    );
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}