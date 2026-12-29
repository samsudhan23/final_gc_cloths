import { Component } from '@angular/core';
import { SignInComponent } from '../../../pages/auth/sign-in/sign-in.component';
import { AuthenticationService } from '../../../pages/service/authentication.service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DeliveryaddressComponent } from '../deliveryaddress/deliveryaddress.component';
import { UserPersonalInfoComponent } from '../user-personal-info/user-personal-info.component';
import { MembershipService } from '../../../shared/service/membership.service';
import { UserService } from '../../admin_module/service/user/user.service';

interface UserProfileSummary {
  name: string;
  email: string;
  initials: string;
  avatarUrl?: string;
}

type OrderStatus = 'Delivered' | 'Out for delivery' | 'Processing';

interface OrderSummary {
  orderNumber: string;
  shippedDate: Date;
  total: number;
  status: OrderStatus;
  cancellable?: boolean;
}

interface MenuItem {
  key: string;
  label: string;
  icon: string;
}

interface Address {
  id: number;
  addressLine1: string; // House / Building
  addressLine2?: string; // Landmark
  phoneNumber: string;
  altPhoneNumber?: string;
  isDefault?: boolean;
}

@Component({
  selector: 'app-user-profile',
  imports: [SignInComponent, CommonModule, ReactiveFormsModule,ButtonModule, DeliveryaddressComponent, UserPersonalInfoComponent],
  templateUrl: './user-profile.component.html',
  styleUrls: ['./user-profile.component.scss']
})
export class UserProfileComponent {
  isLoggedIn: boolean = true;
  user: UserProfileSummary = {
    name: '',
    email: '',
    initials: '',
    avatarUrl: ''
  };

  menuItems: MenuItem[] = [
    { key: 'orders', label: 'Orders', icon: 'pi pi-shopping-bag' },
    { key: 'personal', label: 'My Profile', icon: 'pi pi-user' },
    { key: 'membership', label: 'Membership', icon: 'pi pi-star' },
    { key: 'addresses', label: 'Addresses', icon: 'pi pi-map-marker' },
    { key: 'signout', label: 'Sign out', icon: 'pi pi-sign-out' }
  ];

  activeMenu: string = 'orders';

  orders: OrderSummary[] = [
    {
      orderNumber: '7461201',
      shippedDate: new Date(2019, 2, 30),
      total: 78.0,
      status: 'Delivered'
    },
    {
      orderNumber: '7461202',
      shippedDate: new Date(2019, 2, 30),
      total: 118.25,
      status: 'Out for delivery',
      cancellable: true
    },
    {
      orderNumber: '7461203',
      shippedDate: new Date(2019, 2, 30),
      total: 57.49,
      status: 'Processing',
      cancellable: true
    }
  ];

  addressForm!: FormGroup;
  addresses: Address[] = [];
  editingAddressId: number | null = null;
  toastVisible: boolean = false;
  toastMessage: string = '';

  membershipSummary: any = null;

  constructor(
    private auth: AuthenticationService,
    private fb: FormBuilder,
    private router: Router,
    private membershipService: MembershipService,
    private userService: UserService
  ) {

  }

  ngOnInit() {
    const rolePeremission = this.auth?.getCurrentUser()
    if (rolePeremission?.role === 'user') {
      this.isLoggedIn = false;
      this.loadUserProfile();
      this.membershipService.refresh().subscribe((membership) => this.membershipSummary = membership);
    } else {
      this.isLoggedIn = true;
    }

    this.addressForm = this.fb.group({
      addressLine1: ['', [Validators.required, Validators.maxLength(120)]],
      addressLine2: [''],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^[0-9]{10,15}$/)]],
      altPhoneNumber: ['', [Validators.pattern(/^[0-9]{10,15}$/)]],
      isDefault: [false]
    });
  }

  setActiveMenu(menuKey: string): void {
    if (menuKey === 'membership') {
      this.router.navigate(['/user/membership']);
      return;
    }
    this.activeMenu = menuKey;
  }

  viewOrder(orderNumber: string): void {
    this.router.navigate(['/user/view-order', orderNumber]);
  }

  getStatusClass(status: OrderStatus): string {
    switch (status) {
      case 'Delivered':
        return 'delivered';
      case 'Out for delivery':
        return 'out-for-delivery';
      default:
        return 'processing';
    }
  }

  getActiveMenuLabel(): string {
    const current = this.menuItems.find((m) => m.key === this.activeMenu);
    return current ? current.label : '';
  }

  onAvatarError(): void {
    // If the image fails to load, fallback to initials
    this.user = { ...this.user, avatarUrl: '' };
  }

  onProfileImageChanged(avatarUrl: string): void {
    this.user = { ...this.user, avatarUrl };
  }

  openProfileEditor(): void {
    this.setActiveMenu('personal');
  }

  showAddresses(): void {
    this.setActiveMenu('addresses');
  }

  editAddress(address: Address): void {
    this.editingAddressId = address.id;
    this.addressForm.reset({
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || '',
      phoneNumber: address.phoneNumber,
      altPhoneNumber: address.altPhoneNumber || '',
      isDefault: !!address.isDefault
    });
    this.showAddresses();
  }

  addNewAddress(): void {
    this.editingAddressId = null;
    this.addressForm.reset({
      addressLine1: '',
      addressLine2: '',
      phoneNumber: '',
      altPhoneNumber: '',
      isDefault: false
    });
    this.showAddresses();
  }

  saveAddress(): void {
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      return;
    }
    const value = this.addressForm.value as Address;
    if (value.isDefault) {
      this.addresses = this.addresses.map(a => ({ ...a, isDefault: false }));
    }
    if (this.editingAddressId != null) {
      this.addresses = this.addresses.map(a =>
        a.id === this.editingAddressId ? { ...a, ...value, id: this.editingAddressId! } : a
      );
    } else {
      const nextId = Math.max(0, ...this.addresses.map(a => a.id)) + 1;
      this.addresses = [...this.addresses, { ...value, id: nextId }];
    }
    this.editingAddressId = null;
  }

  deleteAddress(id: number): void {
    this.addresses = this.addresses.filter(a => a.id !== id);
  }

  setDefaultAddress(id: number): void {
    this.addresses = this.addresses.map(a => ({ ...a, isDefault: a.id === id }));
  }

  onPersonalProfileSaved(data: any): void {
    this.showToast('Profile saved successfully');
    const name = data?.name || data?.fullName || this.user.name;
    this.user = {
      ...this.user,
      name,
      email: data?.email || this.user.email,
      initials: this.buildInitials(name),
      avatarUrl: this.resolveAvatarUrl(data?.avatar) || this.user.avatarUrl
    };
  }

  private loadUserProfile(): void {
    const current = this.auth.getCurrentUser() || {};
    const userId = current._id || current.id;
    const fallbackName = current.name || current.email?.split('@')[0] || 'User';
    this.applyUserSummary({
      name: fallbackName,
      email: current.email || '',
      avatar: current.avatar
    });

    if (!userId) return;

    this.userService.getUserProfile(String(userId)).subscribe({
      next: (res: any) => {
        if (res?.result) {
          this.applyUserSummary(res.result);
        }
      },
      error: () => {
        this.applyUserSummary({
          name: fallbackName,
          email: current.email || '',
          avatar: ''
        });
      }
    });
  }

  private applyUserSummary(data: any): void {
    const name = data?.name || this.user.name || 'User';
    this.user = {
      name,
      email: data?.email || this.user.email || '',
      initials: this.buildInitials(name),
      avatarUrl: this.resolveAvatarUrl(data?.avatar)
    };
  }

  private resolveAvatarUrl(avatar: any): string {
    if (!avatar) return '';
    if (typeof avatar === 'string') return avatar;
    if (avatar?.data) {
      return `data:${avatar.contentType || 'image/jpeg'};base64,${avatar.data}`;
    }
    return '';
  }

  private buildInitials(name: string): string {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return 'U';
    return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join('');
  }

  logOut(): void {
    // Clear session and navigate to home, then hard reload the app
    try {
      localStorage.removeItem('role');
      localStorage.removeItem('user');
    } catch { }
    this.router.navigate(['/user/home']).then(() => {
      window.location.reload();
    });
  }


  private showToast(message: string): void {
    this.toastMessage = message;
    this.toastVisible = true;
    setTimeout(() => {
      this.toastVisible = false;
    }, 2000);
  }
}
