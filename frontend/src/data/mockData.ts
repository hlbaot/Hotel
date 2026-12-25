import { Room, User, Review } from "../types";

export const MOCK_ADMIN_USER: User = {
  id: 1,
  username: "admin",
  fullName: "Bùi Bảo Toàn (Chủ Trọ)",
  phone: "0901234567",
  idCard: "079201001234",
  role: "ADMIN",
  active: true,
  createdAt: "2026-01-15T08:00:00",
};

export const MOCK_CUSTOMER_USER: User = {
  id: 2,
  username: "khachhang",
  fullName: "Nguyễn Thu Hà",
  phone: "0987654321",
  idCard: "079202005678",
  role: "CUSTOMER",
  active: true,
  createdAt: "2026-02-10T10:30:00",
};

export const MOCK_ROOMS: Room[] = [
  {
    id: 101,
    roomNumber: "P.101",
    price: 3200000,
    area: 22,
    description: "Phòng tầng 1, ban công đón nắng sớm, đầy đủ máy lạnh inverter, tủ lạnh và giường nệm mới.",
    status: "AVAILABLE",
    imageUrl: "/images/room-2.jpg",
  },
  {
    id: 102,
    roomNumber: "P.102",
    price: 2800000,
    area: 18,
    description: "Phòng yên tĩnh, cửa sổ trời thoáng khí, có gác lửng đúc chắc chắn, kệ bếp nấu ăn riêng.",
    status: "AVAILABLE",
    imageUrl: "/images/room-1.jpg",
  },
  {
    id: 201,
    roomNumber: "P.201",
    price: 3500000,
    area: 25,
    description: "Phòng studio góc 2 mặt thoáng, máy giặt riêng, bàn làm việc gỗ sồi tự nhiên ấm áp.",
    status: "AVAILABLE",
    imageUrl: "/images/room-3.jpg",
  },
  {
    id: 202,
    roomNumber: "P.202",
    price: 3000000,
    area: 20,
    description: "Phòng có ban công hoa giấy lãng mạn, vệ sinh khép kín sạch bóng, sẵn máy nước nóng.",
    status: "OCCUPIED",
    imageUrl: "/images/room-1.jpg",
  },
  {
    id: 301,
    roomNumber: "P.301",
    price: 4000000,
    area: 30,
    description: "Căn hộ mini tầng thượng kèm sân vườn riêng, thích hợp cho cặp đôi hoặc người thích không gian mở.",
    status: "AVAILABLE",
    imageUrl: "/images/hero-banner.jpg",
  },
  {
    id: 302,
    roomNumber: "P.302",
    price: 2600000,
    area: 16,
    description: "Phòng ấm cúng giá sinh viên, gác cao không đụng đầu, wifi cáp quang tốc độ cao.",
    status: "MAINTENANCE",
    imageUrl: "/images/room-2.jpg",
  },
];

export const MOCK_REVIEWS: Review[] = [
  {
    id: "rev-1",
    authorName: "Nguyễn Thu Hà",
    roomNumber: "P.202",
    rating: 5,
    tags: ["🌿 Phòng sạch đẹp", "⚡️ Điện nước chuẩn", "💬 Hỗ trợ nhanh"],
    comment:
      "Mình ở đây được hơn 1 năm rồi, anh Toàn chủ trọ rất dễ tính và tâm lý. Điện nước tính chuẩn theo công tơ riêng, có app theo dõi tiện lợi. Khu nhà an ninh, để xe thoải mái.",
    date: "28/09/2026",
    avatarColor: "#2F8F83",
    verified: true,
  },
  {
    id: "rev-2",
    authorName: "Trần Minh Quang",
    roomNumber: "P.101",
    rating: 5,
    tags: ["🔒 An ninh tốt", "💰 Giá hợp lý"],
    comment:
      "Khóa cổng vân tay xịn xò, camera 24/7 nên đi làm về muộn rất an tâm. Phòng cách âm khá ổn, ban công sáng sớm nhiều nắng thoáng mát.",
    date: "15/09/2026",
    avatarColor: "#E8A06A",
    verified: true,
  },
  {
    id: "rev-3",
    authorName: "Lê Hoàng Phúc",
    roomNumber: "P.201",
    rating: 5,
    tags: ["🌿 Phòng sạch đẹp", "💬 Hỗ trợ nhanh"],
    comment:
      "Hôm trước vòi nước bị rò rỉ nhẹ, báo qua app là chiều anh chủ cho thợ qua thay mới luôn trong 30 phút. Quá ưng ý với dịch vụ chăm sóc khách!",
    date: "02/09/2026",
    avatarColor: "#4E9F76",
    verified: true,
  },
];

// In-memory list of registered users for mock demo
const registeredUsers: User[] = [MOCK_ADMIN_USER, MOCK_CUSTOMER_USER];

export async function mockLogin(payload: { username: string; password: string }): Promise<User> {
  // Giả lập độ trễ 300ms
  await new Promise((resolve) => setTimeout(resolve, 300));

  if (payload.username === "admin" && (payload.password === "admin123" || payload.password === "admin")) {
    return MOCK_ADMIN_USER;
  }

  if (payload.username === "khachhang" && (payload.password === "123456" || payload.password === "khachhang")) {
    return MOCK_CUSTOMER_USER;
  }

  // Kiểm tra trong danh sách user vừa tạo
  const found = registeredUsers.find((u) => u.username === payload.username);
  if (found) {
    return found;
  }

  // Tự động tạo user khách hàng nếu người dùng nhập tài khoản bất kỳ (giúp test mượt mà)
  if (payload.username && payload.password) {
    const dynamicUser: User = {
      id: Date.now(),
      username: payload.username,
      fullName: payload.username === "admin" ? "Quản Trị Viên" : `Khách Thuê (${payload.username})`,
      phone: "0900000000",
      idCard: null,
      role: payload.username.toLowerCase().includes("admin") ? "ADMIN" : "CUSTOMER",
      active: true,
      createdAt: new Date().toISOString(),
    };
    return dynamicUser;
  }

  throw { status: 401, message: "Tên đăng nhập hoặc mật khẩu không đúng!" };
}

export async function mockRegister(payload: {
  fullName: string;
  username: string;
  password: string;
  phone?: string;
  idCard?: string;
}): Promise<User> {
  await new Promise((resolve) => setTimeout(resolve, 300));

  const newUser: User = {
    id: Date.now(),
    username: payload.username,
    fullName: payload.fullName,
    phone: payload.phone || null,
    idCard: payload.idCard || null,
    role: payload.username.toLowerCase().includes("admin") ? "ADMIN" : "CUSTOMER",
    active: true,
    createdAt: new Date().toISOString(),
  };

  registeredUsers.push(newUser);
  return newUser;
}

export async function mockGetRooms(): Promise<Room[]> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  return MOCK_ROOMS;
}

